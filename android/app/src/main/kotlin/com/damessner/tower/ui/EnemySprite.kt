package com.damessner.tower.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asComposePath
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.unit.dp
import androidx.core.graphics.PathParser
import com.damessner.tower.core.engine.EnemyState
import com.damessner.tower.core.model.EnemyBehavior
import com.damessner.tower.core.model.EnemyDefinition

@Composable
fun EnemySprite(
    enemy: EnemyState,
    definition: EnemyDefinition,
    modifier: Modifier = Modifier,
) {
    val color = remember(definition) { parseColor(definition.color) }
    val accent = remember(definition) { parseColor(definition.accent) }
    val runnerPath = remember { enemySvgPath("M58 32 L12 16 L24 32 L12 48 Z") }
    val plowPath = remember { enemySvgPath("M50 21 L62 32 L50 43 Z") }

    Canvas(modifier) {
        val barHeight = 4.dp.toPx()
        val healthRatio = (enemy.health / enemy.maxHealth).toFloat().coerceIn(0f, 1f)
        drawRoundRect(
            color = Color(0xFF0B1120),
            topLeft = Offset.Zero,
            size = Size(size.width, barHeight),
            cornerRadius = CornerRadius(barHeight / 2f),
        )
        drawRoundRect(
            color = if (EnemyBehavior.BOSS in definition.behaviors) color else Color(0xFF4ADE80),
            topLeft = Offset.Zero,
            size = Size(size.width * healthRatio, barHeight),
            cornerRadius = CornerRadius(barHeight / 2f),
        )

        val factor = minOf(size.width, size.height - barHeight) / 64f
        withTransform({
            translate(0f, barHeight)
            scale(factor, factor)
        }) {
            when (definition.id) {
                "grunt" -> {
                    drawOval(color, Offset(10f, 18f), Size(34f, 28f))
                    drawOval(accent, Offset(10f, 18f), Size(34f, 28f), style = Stroke(1.5f))
                    drawCircle(color, 9f, Offset(43f, 32f))
                    drawCircle(accent, 9f, Offset(43f, 32f), style = Stroke(1.5f))
                    drawCircle(Color(0xFF0B1120), 2.4f, Offset(46f, 29f))
                    drawCircle(Color(0xFF0B1120), 2.4f, Offset(46f, 35f))
                    drawLine(accent, Offset(14f, 24f), Offset(8f, 18f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(14f, 40f), Offset(8f, 46f), 3f, StrokeCap.Round)
                }
                "runner" -> {
                    drawPath(runnerPath, color)
                    drawPath(runnerPath, accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawCircle(Color(0xFF0B1120), 3f, Offset(44f, 32f))
                }
                "tank" -> {
                    drawRoundRect(color, Offset(8f, 15f), Size(42f, 34f), CornerRadius(8f))
                    drawRoundRect(
                        color = accent,
                        topLeft = Offset(8f, 15f),
                        size = Size(42f, 34f),
                        cornerRadius = CornerRadius(8f),
                        style = Stroke(1.5f),
                    )
                    drawLine(accent.copy(alpha = 0.6f), Offset(18f, 17f), Offset(18f, 47f), 2f)
                    drawLine(accent.copy(alpha = 0.6f), Offset(28f, 17f), Offset(28f, 47f), 2f)
                    drawPath(plowPath, accent)
                    drawCircle(accent.copy(alpha = 0.85f), 7f, Offset(36f, 32f))
                }
                "boss" -> {
                    for (index in 0 until 8) {
                        rotate(degrees = index * 45f, pivot = Offset(32f, 32f)) {
                            drawLine(color, Offset(32f, 32f), Offset(32f, 5f), 5f, StrokeCap.Round)
                        }
                    }
                    drawCircle(color, 17f, Offset(32f, 32f))
                    drawCircle(accent, 17f, Offset(32f, 32f), style = Stroke(2f))
                    drawCircle(Color(0xFF0B1120), 3f, Offset(39f, 28f))
                    drawCircle(Color(0xFF0B1120), 3f, Offset(39f, 37f))
                }
                else -> {
                    drawCircle(color, 18f, Offset(32f, 32f))
                    drawCircle(accent, 18f, Offset(32f, 32f), style = Stroke(2f))
                    drawCircle(Color(0xFF0B1120), 3f, Offset(40f, 28f))
                    drawCircle(Color(0xFF0B1120), 3f, Offset(40f, 36f))
                }
            }
            if (enemy.slowFactor < 1.0) {
                drawCircle(Color(0xFF67E8F9), 25f, Offset(32f, 32f), style = Stroke(2f))
            }
        }
    }
}

private fun enemySvgPath(pathData: String): Path =
    PathParser.createPathFromPathData(pathData).asComposePath()
