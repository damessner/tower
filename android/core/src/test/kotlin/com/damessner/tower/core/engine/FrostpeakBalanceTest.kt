package com.damessner.tower.core.engine

import com.damessner.tower.core.content.GameContentParser
import com.damessner.tower.core.model.Cell
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class FrostpeakBalanceTest {
    @Test
    fun baselineBudgetCanWinFrostpeakWithSimpleBuildStrategy() {
        val content = GameContentParser().parse(
            checkNotNull(javaClass.getResource("/game-content.json")).readText(),
        )
        val engine = GameEngine(content, "frostpeak")
        assertTrue(engine.placeTower("mortar", Cell(2, 1)))
        assertTrue(engine.placeTower("frost", Cell(4, 5)))
        assertTrue(engine.placeTower("arrow", Cell(12, 3)))
        val buildOrder = listOf(
            "cannon" to Cell(3, 3),
            "tesla" to Cell(6, 6),
            "flame" to Cell(6, 7),
            "sniper" to Cell(8, 6),
            "venom" to Cell(10, 5),
            "glacier" to Cell(10, 3),
            "storm" to Cell(12, 5),
            "prism" to Cell(14, 6),
            "drone" to Cell(14, 8),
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
            assertTrue("Wave $waves did not finish", engine.state.status != MatchStatus.RUNNING)
            waves += 1
        }

        assertEquals(
            "Wave ${engine.state.currentWave}, lives ${engine.state.lives}, gold ${engine.state.gold}, towers ${engine.state.towers}",
            MatchStatus.WON,
            engine.state.status,
        )
        assertEquals(10, engine.state.currentWave)
        assertTrue(engine.state.lives > 0)
    }
}
