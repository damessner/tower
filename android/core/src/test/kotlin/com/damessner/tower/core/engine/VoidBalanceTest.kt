package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VoidBalanceTest {
    @Test
    fun baselineBudgetCanWinVoidCitadelWithSimpleBuildStrategy() {
        val content = GameContentParser().parse(
            checkNotNull(javaClass.getResource("/game-content.json")).readText(),
        )
        val engine = GameEngine(content, "void")
        assertTrue(engine.placeTower("chrono", Cell(1, 3)))
        assertTrue(engine.placeTower("mortar", Cell(3, 2)))
        val buildOrder = listOf(
            "arrow" to Cell(4, 2),
            "flame" to Cell(5, 4),
            "cannon" to Cell(7, 6),
            "tesla" to Cell(7, 7),
            "sniper" to Cell(8, 7),
            "glacier" to Cell(9, 4),
            "storm" to Cell(11, 4),
            "prism" to Cell(11, 2),
            "inferno" to Cell(12, 4),
            "railgun" to Cell(13, 5),
            "singularity" to Cell(15, 5),
        )
        var buildIndex = 0

        fun spendGold() {
            var spent = true
            while (spent) {
                spent = false
                if (buildIndex < buildOrder.size) {
                    val (towerId, cell) = buildOrder[buildIndex]
                    val definition = engine.towerDefinition(towerId)
                    if (engine.state.gold >= definition.cost && engine.placeTower(towerId, cell)) {
                        buildIndex += 1
                        spent = true
                        continue
                    }
                }
                if (buildIndex >= buildOrder.size) {
                    val upgrade = engine.state.towers
                        .filter { it.level < content.settings.maxTowerLevel }
                        .sortedWith(compareBy({ it.level }, { it.id }))
                        .firstOrNull { tower ->
                            val cost = engine.upgradeCostFor(tower.id)
                            cost != null && engine.state.gold >= cost
                        }
                    if (upgrade != null && engine.upgradeTower(upgrade.id)) spent = true
                }
            }
        }

        var waves = 0
        while (engine.state.status != MatchStatus.WON && engine.state.status != MatchStatus.LOST && waves < 10) {
            if (engine.state.status == MatchStatus.READY) {
                spendGold()
                assertTrue(engine.startWave())
            }
            var elapsed = 0.0
            while (engine.state.status == MatchStatus.RUNNING && elapsed < 300.0) {
                spendGold()
                engine.advanceSimulation(0.5)
                elapsed += 0.5
            }
            assertTrue("Wave ${engine.state.currentWave} did not finish", engine.state.status != MatchStatus.RUNNING)
            waves += 1
        }

        assertEquals(
            "Wave ${engine.state.currentWave}, lives ${engine.state.lives}, gold ${engine.state.gold}, " +
                "towers ${engine.state.towers}, enemies ${engine.state.enemies.size}",
            MatchStatus.WON,
            engine.state.status,
        )
        assertEquals(10, engine.state.currentWave)
        assertTrue(engine.state.lives > 0)
    }
}
