package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.SpawnGroup
import com.damessner.tower.core.model.WaveDefinition
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class DesertEngineTest {
    private val content = GameContentParser().parse(
        checkNotNull(javaClass.getResource("/game-content.json")).readText(),
    )

    @Test
    fun flameBurnDealsExactConfiguredTotal() {
        val engine = desertEngine(listOf(SpawnGroup("grunt", 1, 1.0, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "flame") it.copy(cooldown = 100.0) else it
                },
            )
        }
        engine.placeTower("flame", Cell(1, 7))
        engine.startWave()

        advanceUntil(engine, 15.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 20.0 }

        assertEquals(20.0, engine.state.towers.single().damageDealt, 0.0001)
        assertEquals(80.0, engine.state.enemies.single().health, 0.0001)
        assertTrue(engine.state.enemies.single().damageOverTime.isEmpty())
    }

    @Test
    fun rapidFlameRefreshesPreserveBurnTickProgress() {
        val engine = desertEngine(listOf(SpawnGroup("grunt", 1, 1.0, 0.0))) { current ->
            current.copy(
                enemies = current.enemies.map {
                    if (it.id == "grunt") it.copy(health = 1_000.0) else it
                },
                towers = current.towers.map {
                    if (it.id == "flame") it.copy(damage = 0.1) else it
                },
            )
        }
        engine.placeTower("flame", Cell(1, 7))
        engine.startWave()
        advanceUntil(engine, 10.0) { it.enemies.any { enemy -> enemy.damageOverTime.isNotEmpty() } }

        val damageAtApplication = engine.state.towers.single().damageDealt
        engine.advanceSimulation(0.6)

        assertTrue(engine.state.towers.single().damageDealt - damageAtApplication > 2.0)
    }

    @Test
    fun poisonRefreshesInsteadOfStacking() {
        val engine = desertEngine(listOf(SpawnGroup("grunt", 1, 1.0, 0.0))) { current ->
            current.copy(
                enemies = current.enemies.map {
                    if (it.id == "grunt") it.copy(health = 1_000.0) else it
                },
            )
        }
        engine.placeTower("venom", Cell(1, 7))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.enemies.any { enemy -> enemy.damageOverTime.isNotEmpty() } }
        engine.advanceSimulation(2.0)

        val effects = engine.state.enemies.single().damageOverTime
        assertEquals(1, effects.size)
        assertEquals(DamageOverTimeType.POISON, effects.single().type)
    }

    @Test
    fun sandwormContinuesMovingButCannotBeTargetedWhileBurrowed() {
        val engine = desertEngine(listOf(SpawnGroup("sandworm", 1, 1.0, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "arrow") it.copy(damage = 1.0, range = 100.0, cooldown = 0.1) else it
                },
            )
        }
        engine.placeTower("arrow", Cell(1, 7))
        engine.startWave()
        advanceUntil(engine, 10.0) { state ->
            state.enemies.any { it.burrowUntil > state.elapsedSeconds }
        }

        val damageBefore = engine.state.towers.single().damageDealt
        val distanceBefore = engine.state.enemies.single().distance
        engine.advanceSimulation(1.0)

        assertEquals(damageBefore, engine.state.towers.single().damageDealt, 0.0001)
        assertTrue(engine.state.enemies.single().distance > distanceBefore)

        engine.advanceSimulation(1.2)
        assertTrue(engine.state.towers.single().damageDealt > damageBefore)
    }

    @Test
    fun sniperPrefersTheStrongestTarget() {
        val engine = desertEngine(
            listOf(
                SpawnGroup("grunt", 1, 1.0, 0.0),
                SpawnGroup("tank", 1, 1.0, 0.0),
            ),
        ) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "sniper") it.copy(cooldown = 100.0) else it
                },
            )
        }
        engine.placeTower("sniper", Cell(1, 7))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 > 0.0 }

        assertEquals(100.0, engine.state.enemies.first { it.definitionId == "grunt" }.health, 0.0001)
        assertEquals(213.0, engine.state.enemies.first { it.definitionId == "tank" }.health, 0.0001)
    }

    private fun desertEngine(
        groups: List<SpawnGroup>,
        transform: (GameContent) -> GameContent = { it },
    ): GameEngine {
        val desert = content.maps.first { it.id == "desert" }
            .copy(waves = listOf(WaveDefinition(1, groups)))
        val custom = content.copy(
            maps = content.maps.map { map -> if (map.id == "desert") desert else map },
        )
        return GameEngine(transform(custom), "desert")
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
