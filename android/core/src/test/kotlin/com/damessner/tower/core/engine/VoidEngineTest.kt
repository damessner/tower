package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.model.SpawnGroup
import com.damessner.tower.core.model.WaveDefinition
import kotlinx.serialization.json.buildJsonObject
import kotlinx.serialization.json.put
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VoidEngineTest {
    private val content = GameContentParser().parse(
        checkNotNull(javaClass.getResource("/game-content.json")).readText(),
    )

    @Test
    fun phantomShieldAbsorbsDamageBeforeHealthAndDoesNotRegenerate() {
        val engine = voidEngine(listOf(SpawnGroup("phantom", 1, 1.0, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "arrow") it.copy(damage = 120.0, range = 100.0, cooldown = 1.0) else it
                },
            )
        }
        engine.placeTower("arrow", Cell(1, 3))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 120.0 }

        var phantom = engine.state.enemies.single()
        assertEquals(80.0, phantom.shield, 0.0001)
        assertEquals(200.0, phantom.maxShield, 0.0001)
        assertEquals(380.0, phantom.health, 0.0001)
        assertEquals(120.0, engine.state.towers.single().damageDealt, 0.0001)

        engine.advanceSimulation(0.5)
        phantom = engine.state.enemies.single()
        assertEquals(80.0, phantom.shield, 0.0001)

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 240.0 }

        phantom = engine.state.enemies.single()
        assertEquals(0.0, phantom.shield, 0.0001)
        assertEquals(340.0, phantom.health, 0.0001)
        assertEquals(240.0, engine.state.towers.single().damageDealt, 0.0001)
    }

    @Test
    fun singularityPullsEnemiesBackwardByHalfACell() {
        val groups = listOf(SpawnGroup("grunt", 1, 1.0, 0.0))
        val custom = voidContent(groups) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "singularity") it.copy(cooldown = 100.0) else it
                },
            )
        }
        val engine = GameEngine(custom, "void")
        val control = GameEngine(custom, "void")
        engine.placeTower("singularity", Cell(3, 2))
        engine.startWave()
        control.startWave()

        advanceUntil(engine, 15.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 > 0.0 }
        while (control.state.elapsedSeconds + 1e-9 < engine.state.elapsedSeconds) {
            control.advanceSimulation(0.25)
        }

        val pulledDistance = engine.state.enemies.single().distance
        val controlDistance = control.state.enemies.single().distance
        assertEquals(engine.state.elapsedSeconds, control.state.elapsedSeconds, 0.0001)
        assertEquals(0.5, controlDistance - pulledDistance, 0.0001)
        assertTrue(pulledDistance >= 0.0)
    }

    @Test
    fun railgunPiercesMultipleAlignedTargets() {
        val engine = voidEngine(listOf(SpawnGroup("grunt", 3, 0.01, 0.0))) { current ->
            current.copy(
                enemies = current.enemies.map {
                    if (it.id == "grunt") it.copy(health = 1_000.0) else it
                },
                towers = current.towers.map {
                    if (it.id == "railgun") it.copy(
                        cooldown = 100.0,
                        range = 100.0,
                        parameters = buildJsonObject { put("beamWidth", 2.0) },
                    ) else it
                },
            )
        }
        engine.placeTower("railgun", Cell(3, 2))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 240.0 }

        val damaged = engine.state.enemies.count { it.health < it.maxHealth }
        assertTrue("Expected at least two piercing targets: ${engine.state.enemies}", damaged >= 2)
        assertEquals(damaged * 120.0, engine.state.towers.single().damageDealt, 0.0001)
    }

    @Test
    fun infernoMeteorDamagesAGroup() {
        val engine = voidEngine(listOf(SpawnGroup("grunt", 3, 0.01, 0.0))) { current ->
            current.copy(
                enemies = current.enemies.map {
                    if (it.id == "grunt") it.copy(health = 1_000.0) else it
                },
                towers = current.towers.map {
                    if (it.id == "inferno") it.copy(cooldown = 100.0, range = 100.0) else it
                },
            )
        }
        engine.placeTower("inferno", Cell(3, 2))
        engine.startWave()

        advanceUntil(engine, 10.0) { it.towers.firstOrNull()?.damageDealt ?: 0.0 >= 200.0 }

        val damaged = engine.state.enemies.count { it.health < it.maxHealth }
        assertTrue("Expected at least two meteor targets: ${engine.state.enemies}", damaged >= 2)
        assertEquals(damaged * 100.0, engine.state.towers.single().damageDealt, 0.0001)
    }

    @Test
    fun chronoTimeBubbleSlowsEveryEnemyInRange() {
        val engine = voidEngine(listOf(SpawnGroup("grunt", 2, 0.01, 0.0))) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "chrono") it.copy(cooldown = 100.0) else it
                },
            )
        }
        engine.placeTower("chrono", Cell(1, 3))
        engine.startWave()

        advanceUntil(engine, 10.0) { state -> state.enemies.any { it.slowUntil > state.elapsedSeconds } }

        val slowed = engine.state.enemies.filter { it.slowUntil > engine.state.elapsedSeconds }
        assertTrue("Expected a group slow: ${engine.state.enemies}", slowed.size >= 2)
        slowed.forEach { assertEquals(0.65, it.slowFactor, 0.0001) }
    }

    @Test
    fun riftlingBlinksForwardOnSchedule() {
        val groups = listOf(SpawnGroup("riftling", 1, 1.0, 0.0))
        val blinking = GameEngine(voidContent(groups), "void")
        val control = GameEngine(
            voidContent(groups) { current ->
                current.copy(
                    enemies = current.enemies.map {
                        if (it.id == "riftling") {
                            it.copy(parameters = buildJsonObject {
                                put("blinkInterval", 1_000.0)
                                put("blinkCells", 1.0)
                            })
                        } else {
                            it
                        }
                    },
                )
            },
            "void",
        )
        blinking.startWave()
        control.startWave()
        blinking.advanceSimulation(5.0)
        control.advanceSimulation(5.0)

        val blinkDistance = blinking.state.enemies.single().distance
        val controlDistance = control.state.enemies.single().distance
        assertTrue(
            "Expected a one-cell blink: blink=$blinkDistance control=$controlDistance",
            blinkDistance > controlDistance + 0.9,
        )
    }

    @Test
    fun freezePreventsScheduledBlinks() {
        val groups = listOf(SpawnGroup("riftling", 1, 1.0, 0.0))
        val custom = voidContent(groups) { current ->
            current.copy(
                towers = current.towers.map {
                    if (it.id == "glacier") it.copy(
                        range = 100.0,
                        cooldown = 100.0,
                        parameters = buildJsonObject {
                            put("freezeDuration", 10.0)
                            put("radius", 1.0)
                        },
                    ) else it
                },
            )
        }
        val blinking = GameEngine(custom, "void")
        val control = GameEngine(
            custom.copy(
                enemies = custom.enemies.map {
                    if (it.id == "riftling") {
                        it.copy(parameters = buildJsonObject {
                            put("blinkInterval", 1_000.0)
                            put("blinkCells", 1.0)
                        })
                    } else {
                        it
                    }
                },
            ),
            "void",
        )
        blinking.placeTower("glacier", Cell(1, 3))
        control.placeTower("glacier", Cell(1, 3))
        blinking.startWave()
        control.startWave()
        blinking.advanceSimulation(5.0)
        control.advanceSimulation(5.0)

        assertTrue(blinking.state.enemies.single().freezeUntil > blinking.state.elapsedSeconds)
        assertEquals(
            control.state.enemies.single().distance,
            blinking.state.enemies.single().distance,
            0.0001,
        )
    }

    @Test
    fun riftlingBlinkCannotMovePastTheBase() {
        val engine = voidEngine(listOf(SpawnGroup("riftling", 1, 1.0, 0.0))) { current ->
            current.copy(
                maps = current.maps.map { map ->
                    if (map.id == "void") map.copy(
                        path = listOf(Cell(0, 0), Cell(1, 0)),
                        plots = listOf(Cell(0, 1)),
                        startingLives = 20,
                    ) else map
                },
                enemies = current.enemies.map {
                    if (it.id == "riftling") it.copy(
                        speed = 0.0,
                        parameters = buildJsonObject {
                            put("blinkInterval", 0.1)
                            put("blinkCells", 1.0)
                        },
                    ) else it
                },
            )
        }
        engine.startWave()

        var steps = 0
        while (engine.state.status == MatchStatus.RUNNING && steps < 120) {
            engine.advanceSimulation(1.0 / 60.0)
            assertTrue(engine.state.enemies.all { it.distance <= engine.pathGeometry.totalLength })
            steps += 1
        }

        assertEquals(19, engine.state.lives)
        assertTrue(engine.state.enemies.isEmpty())
    }

    @Test
    fun devourerSpawnsRiftlingsThatPreventWaveCompletion() {
        val engine = voidEngine(listOf(SpawnGroup("devourer", 1, 1.0, 0.0))) { current ->
            current.copy(
                enemies = current.enemies.map {
                    if (it.id == "devourer") it.copy(
                        speed = 0.0,
                        parameters = buildJsonObject {
                            put("spawnEnemy", "riftling")
                            put("spawnInterval", 0.5)
                            put("spawnCount", 2)
                        },
                    ) else it
                },
            )
        }
        engine.startWave()

        advanceUntil(engine, 2.0) { it.enemies.size >= 3 }

        assertEquals(1, engine.state.enemies.count { it.definitionId == "devourer" })
        assertEquals(2, engine.state.enemies.count { it.definitionId == "riftling" })
        assertEquals(MatchStatus.RUNNING, engine.state.status)
        assertTrue(engine.state.waveActive)

        advanceUntil(engine, 2.0) { it.enemies.size >= 5 }

        assertEquals(4, engine.state.enemies.count { it.definitionId == "riftling" })
        assertTrue(engine.state.enemies.filter { it.definitionId == "riftling" }.all { it.health == 160.0 })
        assertEquals(MatchStatus.RUNNING, engine.state.status)
    }

    private fun voidContent(
        groups: List<SpawnGroup>,
        transform: (GameContent) -> GameContent = { it },
    ): GameContent {
        val void = content.maps.first { it.id == "void" }
            .copy(waves = listOf(WaveDefinition(1, groups)), startingGold = 5_000)
        val custom = content.copy(
            maps = content.maps.map { map -> if (map.id == "void") void else map },
        )
        return transform(custom)
    }

    private fun voidEngine(
        groups: List<SpawnGroup>,
        transform: (GameContent) -> GameContent = { it },
    ): GameEngine = GameEngine(voidContent(groups, transform), "void")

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
