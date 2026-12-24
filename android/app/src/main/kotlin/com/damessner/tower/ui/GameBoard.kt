package com.damessner.tower.ui

import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.unit.dp
import com.damessner.tower.core.engine.GameEngine
import com.damessner.tower.core.engine.GameState
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameMap

@Composable
fun GameBoard(
    map: GameMap,
    engine: GameEngine,
    snapshot: GameState,
    selectedTowerId: Long?,
    rangeOverlay: RangeOverlay?,
    onCellTap: (Cell) -> Unit,
    onTowerTap: (Long) -> Unit,
    modifier: Modifier = Modifier,
) {
    BoxWithConstraints(modifier) {
        val cellWidth = maxWidth / GRID_COLUMNS
        val cellHeight = maxHeight / GRID_ROWS

        MapCanvas(
            map = map,
            modifier = Modifier.matchParentSize(),
            rangeOverlay = rangeOverlay,
            onCellTap = onCellTap,
            elapsedSeconds = snapshot.elapsedSeconds,
            occupiedCells = remember(snapshot.towers) { snapshot.towers.map { it.cell }.toSet() },
        )

        snapshot.towers.forEach { tower ->
            val definition = engine.towerDefinition(tower.definitionId)
            val spriteSize = cellWidth * 0.72f
            val selected = tower.id == selectedTowerId
            TowerSprite(
                tower = definition,
                elapsedSeconds = snapshot.elapsedSeconds,
                isFiring = tower.cooldownRemaining > 0.0 &&
                    definition.cooldown - tower.cooldownRemaining < 0.12,
                level = tower.level,
                modifier = Modifier
                    .offset(
                        x = cellWidth * (tower.cell.x + 0.5f) - spriteSize / 2f,
                        y = cellHeight * (tower.cell.y + 0.5f) - spriteSize / 2f,
                    )
                    .size(spriteSize)
                    .then(
                        if (selected) {
                            Modifier.border(2.dp, parseColor(definition.accent), CircleShape)
                        } else {
                            Modifier
                        },
                    )
                    .clickable { onTowerTap(tower.id) },
            )
        }

        snapshot.enemies.forEach { enemy ->
            val definition = engine.enemyDefinition(enemy.definitionId)
            val position = engine.positionOf(enemy)
            val spriteSize = cellWidth * 0.62f
            EnemySprite(
                enemy = enemy,
                definition = definition,
                isFrozen = enemy.freezeUntil > snapshot.elapsedSeconds,
                elapsedSeconds = snapshot.elapsedSeconds,
                modifier = Modifier
                    .offset(
                        x = cellWidth * (position.x.toFloat() + 0.5f) - spriteSize / 2f,
                        y = cellHeight * (position.y.toFloat() + 0.5f) - spriteSize / 2f,
                    )
                    .size(spriteSize)
                    .alpha(if (enemy.burrowUntil > snapshot.elapsedSeconds) 0.35f else 1f),
            )
        }

        CombatEffects(
            snapshot = snapshot,
            engine = engine,
            modifier = Modifier.matchParentSize(),
        )
    }
}

private const val GRID_COLUMNS = 16
private const val GRID_ROWS = 10
