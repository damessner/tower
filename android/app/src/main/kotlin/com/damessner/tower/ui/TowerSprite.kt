package com.damessner.tower.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.withTransform
import com.damessner.tower.core.model.TowerDefinition

@Composable
fun TowerSprite(
    tower: TowerDefinition,
    modifier: Modifier = Modifier,
    elapsedSeconds: Double = 0.0,
    isFiring: Boolean = false,
    level: Int = 1,
) {
    val sprite = rememberVectorSprite(tower.id)
    val color = remember(tower) { parseColor(tower.color) }
    val accent = remember(tower) { parseColor(tower.accent) }
    Canvas(modifier) {
        val factor = minOf(size.width, size.height) / SPRITE_SIZE
        withTransform({ scale(factor, factor) }) {
            sprite.draw(this, color, accent, elapsedSeconds, isFiring)
            repeat(3) { index ->
                drawCircle(
                    color = if (index < level) accent else Color(0xFF334155),
                    radius = 1.6f,
                    center = Offset(26f + index * 6f, 58f),
                )
            }
        }
    }
}

private const val SPRITE_SIZE = 64f
