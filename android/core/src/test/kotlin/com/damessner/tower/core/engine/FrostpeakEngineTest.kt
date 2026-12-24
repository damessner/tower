package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.SpawnGroup
import com.damessner.tower.core.model.TargetingMode
import com.damessner.tower.core.model.WaveDefinition
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FrostpeakEngineTest {
    private val content = GameContentParser().parse(
        checkNotNull(javaClass.getResource("/game-content.json")).readText(),
    )

    @Test
    fun glacierFreezesMovementAndResistsYetiDuration() {
        val engine = frostpeakEngine(
            listOf(SpawnGroup("grunt", 1, 1.0, 0.0), SpawnGroup("yeti", 1, 1.0, 0.0)),
        ) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "glacier") it.copy(cooldown = 100.0) else it
                },
            )
        }
        engine.placeTower("glacier", Cell(2, 1))
        engine.startWave()
        advanceUntil(engine, 10.0) { state -> state.enemies.any { it.freezeUntil > state.elapsedSeconds } }

        val grunt = engine.state.enemies.first { it.definitionId == "grunt" }
        val yeti = engine.state.enemies.first { it.definitionId == "yeti" }
        val gruntRemaining = grunt.freezeUntil - engine.state.elapsedSeconds
        val yetiRemaining = yeti.freezeUntil - engine.state.elapsedSeconds
        assertTrue(gruntRemaining > yetiRemaining)
        assertTrue(yetiRemaining <= 0.5)

        val distance = grunt.distance
        engine.advanceSimulation(0.2)
        assertEquals(distance, engine.state.enemies.first { it.definitionId == "grunt" }.distance, 0.0001)
    }

    @Test
    fun yetiReducesSlowFactorAndDuration() {
        val engine = frostpeakEngine(listOf(SpawnGroup("yeti", 1, 1.0, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "frost") it.copy(cooldown = 100.0) else it
                },
            )
        }
        engine.placeTower("frost", Cell(2, 1))
        engine.startWave()
        advanceUntil(engine, 10.0) { state -> state.enemies.any { it.slowUntil > state.elapsedSeconds } }

        val yeti = engine.state.enemies.single()
        assertEquals(0.8, yeti.slowFactor, 0.0001)
        assertTrue(yeti.slowUntil - engine.state.elapsedSeconds <= 0.81)
    }

    @Test
    fun wispEvasionIsDeterministic() {
        val groups = listOf(SpawnGroup("wisp", 1, 1.0, 0.0))
        val evasionContent = { evasion: Double ->
            frostpeakContent(groups) { current ->
                current.copy(
                    enemies = current.enemies.map {
                        if (it.id == "wisp") it.copy(parameters = buildJsonObject { put("evasion", evasion) }) else it
                    },
                    towers = current.towers.map {
                        if (it.id == "arrow") it.copy(damage = 10.0, range = 100.0, cooldown = 0.1) else it
                    },
                )
            }
        }
        val first = GameEngine(evasionContent(1.0), "frostpeak")
        val second = GameEngine(evasionContent(1.0), "frostpeak")
        first.placeTower("arrow", Cell(2, 1))
        second.placeTower("arrow", Cell(2, 1))
        first.startWave()
        second.startWave()
        first.advanceSimulation(2.0)
        second.advanceSimulation(2.0)

        assertEquals(1.0, first.state.enemies.single().evasion, 0.0001)
        assertEquals(90.0, first.state.enemies.single().health, 0.0001)
        assertEquals(first.state.enemies, second.state.enemies)

        val vulnerable = GameEngine(evasionContent(0.0), "frostpeak")
        vulnerable.placeTower("arrow", Cell(2, 1))
        vulnerable.startWave()
        vulnerable.advanceSimulation(2.0)
        assertTrue(vulnerable.state.towers.single().damageDealt > 0.0)
    }

    @Test
    fun snowstalkerSpeedsUpNearbyAllies() {
        val alone = GameEngine(frostpeakContent(listOf(SpawnGroup("grunt", 1, 1.0, 0.0))), "frostpeak")
        val withAura = GameEngine(
            frostpeakContent(
                listOf(SpawnGroup("grunt", 1, 1.0, 0.0), SpawnGroup("snowstalker", 1, 1.0, 0.0)),
            ),
            "frostpeak",
        )
        alone.startWave()
        withAura.startWave()
        alone.advanceSimulation(1.0)
        withAura.advanceSimulation(1.0)

        val aloneDistance = alone.state.enemies.single().distance
        val auraDistance = withAura.state.enemies.first { it.definitionId == "grunt" }.distance
        assertTrue(auraDistance > aloneDistance + 0.1)
    }

    @Test
    fun prismBeamPiercesMultipleTargets() {
        val engine = frostpeakEngine(listOf(SpawnGroup("grunt", 3, 0.01, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "prism") it.copy(
                        cooldown = 100.0,
                        range = 100.0,
                        parameters = buildJsonObject { put("beamWidth", 2.0) },
                    ) else it
                },
            )
        }
        engine.placeTower("prism", Cell(2, 1))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 48.0 }

        assertEquals(48.0, engine.state.towers.single().damageDealt, 0.0001)
        assertEquals(2, engine.state.enemies.count { it.health < it.maxHealth })
    }

    @Test
    fun stormChainsToFiveTargets() {
        val engine = frostpeakEngine(listOf(SpawnGroup("grunt", 6, 0.01, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "storm") it.copy(cooldown = 100.0) else it
                },
            )
        }
        engine.placeTower("storm", Cell(2, 1))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 100.0 }

        assertEquals(160.0, engine.state.towers.single().damageDealt, 0.0001)
        assertEquals(5, engine.state.enemies.count { it.health < it.maxHealth })
    }

    @Test
    fun droneUsesClosestTargetingAndAttacks() {
        assertEquals(TargetingMode.CLOSEST, content.towers.first { it.id == "drone" }.targeting)
        val engine = frostpeakEngine(listOf(SpawnGroup("grunt", 1, 1.0, 0.0)))
        engine.placeTower("drone", Cell(2, 1))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 > 0.0 }
        assertTrue(engine.state.towers.single().damageDealt > 0.0)
    }

    private fun frostpeakContent(
        groups: List<SpawnGroup>,
        transform: (GameContent) -> GameContent = { it },
    ): GameContent {
        val frostpeak = content.maps.first { it.id == "frostpeak" }
            .copy(waves = listOf(WaveDefinition(1, groups)))
        val custom = content.copy(
            maps = content.maps.map { map -> if (map.id == "frostpeak") frostpeak else map },
        )
        return transform(custom)
    }

    private fun frostpeakEngine(
        groups: List<SpawnGroup>,
        transform: (GameContent) -> GameContent = { it },
    ): GameEngine = GameEngine(frostpeakContent(groups, transform), "frostpeak")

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
        assertTrue(
            "Condition not met after $maxSeconds simulation seconds: ${engine.state.status}, towers=${engine.state.towers}, enemies=${engine.state.enemies}",
            predicate(engine.state),
        )
    }
}
