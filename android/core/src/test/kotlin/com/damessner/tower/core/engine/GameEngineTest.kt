package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.SpawnGroup
import com.damessner.tower.core.model.TargetingMode
import com.damessner.tower.core.model.WaveDefinition
import com.damessner.tower.core.progress.Progression
import com.damessner.tower.core.progress.SaveData
import com.damessner.tower.core.progress.SaveDataCodec
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class GameEngineTest {
    private val content = GameContentParser().parse(
        checkNotNull(javaClass.getResource("/game-content.json")).readText(),
    )

    @Test
    fun placementUpgradeTargetingAndSellUseBaselineEconomy() {
        val engine = GameEngine(content, "greenfield")
        val plot = Cell(3, 2)

        assertTrue(engine.placeTower("arrow", plot))
        assertEquals(300, engine.state.gold)
        assertFalse(engine.placeTower("cannon", plot))
        assertFalse(engine.placeTower("arrow", Cell(0, 0)))
        assertFalse(engine.placeTower("railgun", Cell(5, 4)))

        val towerId = engine.state.towers.single().id
        assertTrue(engine.upgradeTower(towerId))
        assertEquals(225, engine.state.gold)
        assertEquals(2, engine.state.towers.single().level)
        assertTrue(engine.setTargeting(towerId, TargetingMode.STRONGEST))
        assertEquals(TargetingMode.STRONGEST, engine.state.towers.single().targeting)
        assertEquals(122, engine.sellValueFor(towerId))

        assertTrue(engine.sellTower(towerId))
        assertEquals(347, engine.state.gold)
        assertTrue(engine.state.towers.isEmpty())
    }

    @Test
    fun pathGeometryInterpolatesAndClamps() {
        val engine = GameEngine(content, "greenfield")

        assertEquals(GamePosition(-1.0, 1.0), engine.pathGeometry.positionAt(0.0))
        assertEquals(GamePosition(4.0, 1.0), engine.pathGeometry.positionAt(5.0))
        assertEquals(
            GamePosition(16.0, 8.0),
            engine.pathGeometry.positionAt(engine.pathGeometry.totalLength + 10.0),
        )
    }

    @Test
    fun singleTargetKillAwardsBountyAndWaveBonus() {
        val custom = singleWaveContent(listOf(SpawnGroup("grunt", 1, 1.0, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "arrow") it.copy(damage = 1_000.0) else it
                },
            )
        }
        val engine = GameEngine(custom, "greenfield")
        assertTrue(engine.placeTower("arrow", Cell(3, 2)))
        assertTrue(engine.startWave())

        advanceUntil(engine, 30.0) { it.status == MatchStatus.WON }

        assertEquals(20, engine.state.lives)
        assertEquals(337, engine.state.gold)
        assertEquals(1, engine.state.towers.single().kills)
        assertEquals(100.0, engine.state.towers.single().damageDealt, 0.0001)
    }

    @Test
    fun armorReducesEachHit() {
        val custom = singleWaveContent(listOf(SpawnGroup("tank", 1, 1.0, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "arrow") it.copy(damage = 10.0) else it
                },
            )
        }
        val engine = GameEngine(custom, "greenfield")
        engine.placeTower("arrow", Cell(3, 2))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 > 0.0 }

        assertEquals(7.0, engine.state.towers.single().damageDealt, 0.0001)
        assertEquals(293.0, engine.state.enemies.single().health, 0.0001)
    }

    @Test
    fun cannonDamagesMultipleEnemiesWithSplash() {
        val engine = GameEngine(
            singleWaveContent(listOf(SpawnGroup("grunt", 2, 0.1, 0.0))),
            "greenfield",
        )
        engine.placeTower("cannon", Cell(3, 2))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 80.0 }

        assertTrue(engine.state.enemies.size >= 2)
        assertTrue(engine.state.enemies.count { it.health < it.maxHealth } >= 2)
    }

    @Test
    fun frostAppliesSlow() {
        val engine = GameEngine(
            singleWaveContent(listOf(SpawnGroup("grunt", 1, 1.0, 0.0))),
            "greenfield",
        )
        engine.placeTower("frost", Cell(3, 2))
        engine.startWave()

        advanceUntil(engine, 10.0) { state ->
            state.enemies.any { it.slowUntil > state.elapsedSeconds }
        }

        assertEquals(0.5, engine.state.enemies.single { it.slowUntil > engine.state.elapsedSeconds }.slowFactor, 0.0001)
    }

    @Test
    fun teslaChainsToMultipleTargets() {
        val engine = GameEngine(
            singleWaveContent(listOf(SpawnGroup("grunt", 3, 0.1, 0.0))),
            "greenfield",
        )
        engine.placeTower("tesla", Cell(3, 2))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 60.0 }

        assertTrue(engine.state.enemies.count { it.health < it.maxHealth } >= 2)
    }

    @Test
    fun pauseFreezesStateAndSpeedScalesRealTimeOnly() {
        val groups = listOf(SpawnGroup("grunt", 20, 0.2, 0.0))
        val normal = GameEngine(singleWaveContent(groups), "greenfield", initialSpeed = 1)
        val fast = GameEngine(singleWaveContent(groups), "greenfield", initialSpeed = 3)
        normal.startWave()
        fast.startWave()

        normal.advance(0.25)
        fast.advance(0.25)

        assertEquals(0.25, normal.state.elapsedSeconds, 0.0001)
        assertEquals(0.75, fast.state.elapsedSeconds, 0.0001)

        normal.togglePause()
        val paused = normal.state
        normal.advance(10.0)
        assertEquals(paused, normal.state)
        normal.togglePause()
        assertEquals(MatchStatus.RUNNING, normal.state.status)

        val deterministicA = GameEngine(singleWaveContent(groups), "greenfield", initialSpeed = 1)
        val deterministicB = GameEngine(singleWaveContent(groups), "greenfield", initialSpeed = 3)
        deterministicA.startWave()
        deterministicB.startWave()
        deterministicA.advanceSimulation(2.0)
        deterministicB.advanceSimulation(2.0)
        assertEquals(deterministicA.state.enemies, deterministicB.state.enemies)
        assertEquals(deterministicA.state.elapsedSeconds, deterministicB.state.elapsedSeconds, 0.0001)
    }

    @Test
    fun leaksEventuallyCauseDefeat() {
        val engine = GameEngine(content, "greenfield")
        var waves = 0

        while (engine.state.status != MatchStatus.LOST && waves < 10) {
            if (engine.state.status == MatchStatus.READY) assertTrue(engine.startWave())
            advanceUntil(engine, 180.0) { it.status != MatchStatus.RUNNING }
            waves += 1
        }

        assertEquals(MatchStatus.LOST, engine.state.status)
        assertEquals(0, engine.state.lives)
    }

    @Test
    fun fullTenWaveWinUnlocksNextMapAfterSaveRoundTrip() {
        val custom = content.copy(
            settings = content.settings.copy(startingGold = 10_000),
            towers = content.towers.map {
                if (it.id == "arrow") it.copy(damage = 10_000.0, range = 100.0, cooldown = 0.05) else it
            },
        )
        val engine = GameEngine(custom, "greenfield")
        assertTrue(engine.placeTower("arrow", Cell(3, 2)))
        var waves = 0

        while (engine.state.status != MatchStatus.WON && waves < 10) {
            if (engine.state.status == MatchStatus.READY) assertTrue(engine.startWave())
            advanceUntil(engine, 300.0) { it.status != MatchStatus.RUNNING }
            waves += 1
        }

        assertEquals(MatchStatus.WON, engine.state.status)
        assertEquals(10, engine.state.currentWave)
        assertEquals(20, engine.state.lives)

        val completed = Progression.completeMap(content, SaveData(), "greenfield")
        val restored = SaveDataCodec.decodeOrDefault(SaveDataCodec.encode(completed))
        assertTrue("desert" in restored.unlockedMapIds)
        assertEquals(completed, restored)
    }

    private fun singleWaveContent(
        groups: List<SpawnGroup>,
        transform: (GameContent) -> GameContent = { it },
    ): GameContent {
        val greenfield = content.maps[0].copy(waves = listOf(WaveDefinition(1, groups)))
        val custom = content.copy(
            maps = content.maps.mapIndexed { index, map -> if (index == 0) greenfield else map },
        )
        return transform(custom)
    }

    private fun advanceUntil(
        engine: GameEngine,
        maxSeconds: Double,
        predicate: (GameState) -> Boolean,
    ) {
        var elapsed = 0.0
        while (elapsed < maxSeconds && !predicate(engine.state)) {
            engine.advanceSimulation(0.25)
            elapsed += 0.25
        }
        assertTrue("Condition not met after $maxSeconds simulation seconds: ${engine.state.status}", predicate(engine.state))
    }
}
