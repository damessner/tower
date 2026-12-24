package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.SpawnGroup
import com.damessner.tower.core.model.WaveDefinition
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VisualEffectsTest {
    private val content = GameContentParser().parse(
        checkNotNull(javaClass.getResource("/game-content.json")).readText(),
    )

    @Test
    fun singleTargetAttackEmitsProjectileAndHit() {
        val engine = engine("arrow")
        engine.startWave()
        engine.advanceSimulation(FIXED_STEP)

        val types = engine.state.visualEffects.map { it.type }
        assertTrue(types.contains(VisualEffectType.SPAWN))
        assertTrue(types.contains(VisualEffectType.PROJECTILE))
        assertTrue(types.contains(VisualEffectType.HIT))
        val projectile = engine.state.visualEffects.first { it.type == VisualEffectType.PROJECTILE }
        assertEquals(engine.state.towers.single().id, projectile.towerId)
        assertEquals(engine.state.enemies.single().id, projectile.enemyId)
        assertEquals(90.0, engine.state.enemies.single().health, 0.0001)
    }

    @Test
    fun splashImpactIsScheduledAfterProjectile() {
        val engine = engine("cannon")
        engine.startWave()
        engine.advanceSimulation(FIXED_STEP)

        val projectile = engine.state.visualEffects.first { it.type == VisualEffectType.PROJECTILE }
        val splash = engine.state.visualEffects.first { it.type == VisualEffectType.SPLASH }
        assertTrue(splash.startedAt > projectile.startedAt)
        assertTrue(splash.radius > 0.0)
    }

    @Test
    fun expiredEffectsAreRemovedWithoutChangingDamage() {
        val engine = engine("arrow")
        engine.startWave()
        engine.advanceSimulation(FIXED_STEP)
        engine.advanceSimulation(1.0)

        assertTrue(engine.state.visualEffects.isEmpty())
        assertEquals(90.0, engine.state.enemies.single().health, 0.0001)
    }

    @Test
    fun visualEffectPlaybackIsDeterministic() {
        val first = engine("arrow", cooldown = 0.05)
        val second = engine("arrow", cooldown = 0.05)
        first.startWave()
        second.startWave()
        repeat(8) {
            first.advanceSimulation(FIXED_STEP)
            second.advanceSimulation(FIXED_STEP)
        }

        assertEquals(first.state.visualEffects, second.state.visualEffects)
        assertEquals(first.state.nextVisualEffectId, second.state.nextVisualEffectId)
        assertEquals(first.state.enemies, second.state.enemies)
    }

    private fun engine(towerId: String, cooldown: Double = 100.0): GameEngine {
        val greenfield = content.maps.first { it.id == "greenfield" }.copy(
            waves = listOf(WaveDefinition(1, listOf(SpawnGroup("grunt", 1, 1.0, 0.0)))),
        )
        val custom = content.copy(
            maps = content.maps.map { map -> if (map.id == "greenfield") greenfield else map },
            towers = content.towers.map { tower ->
                if (tower.id == towerId) {
                    tower.copy(range = 100.0, cooldown = cooldown, damage = 10.0)
                } else {
                    tower
                }
            },
        )
        return GameEngine(custom, "greenfield").also {
            assertTrue(it.placeTower(towerId, Cell(3, 2)))
        }
    }

    private companion object {
        const val FIXED_STEP = 1.0 / 60.0
    }
}
