package com.damessner.tower.ui

import androidx.compose.foundation.Canvas
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.unit.dp
import com.damessner.tower.core.engine.DamageOverTimeType
import com.damessner.tower.core.engine.EnemyState
import com.damessner.tower.core.model.EnemyBehavior
import com.damessner.tower.core.model.EnemyDefinition

@Composable
fun EnemySprite(
    enemy: EnemyState,
    definition: EnemyDefinition,
    isFrozen: Boolean,
    modifier: Modifier = Modifier,
    elapsedSeconds: Double = 0.0,
) {
    val sprite = rememberVectorSprite(definition.id)
    val color = remember(definition) { parseColor(definition.color) }
    val accent = remember(definition) { parseColor(definition.accent) }

    Canvas(modifier) {
        val barHeight = 4.dp.toPx()
        val shieldBarHeight = if (enemy.maxShield > 0.0) 3.dp.toPx() else 0f
        val totalBarHeight = barHeight + shieldBarHeight
        val corner = CornerRadius(barHeight / 2f)
        val healthRatio = (enemy.health / enemy.maxHealth).toFloat().coerceIn(0f, 1f)
        val healthColor = if (EnemyBehavior.BOSS in definition.behaviors) {
            lerp(Color(0xFFFB7185), Color(0xFFC084FC), healthRatio)
        } else if (healthRatio > 0.5f) {
            lerp(Color(0xFFFBBF24), Color(0xFF4ADE80), healthRatio * 2f - 1f)
        } else {
            lerp(Color(0xFFFB7185), Color(0xFFFBBF24), healthRatio * 2f)
        }

        drawRoundRect(
            color = Color(0xFF02040A),
            topLeft = Offset.Zero,
            size = Size(size.width, totalBarHeight),
            cornerRadius = corner,
        )
        drawRoundRect(
            brush = Brush.horizontalGradient(listOf(healthColor, lerp(healthColor, Color.White, 0.35f))),
            topLeft = Offset.Zero,
            size = Size(size.width * healthRatio, barHeight),
            cornerRadius = corner,
        )
        if (shieldBarHeight > 0f) {
            val shieldRatio = (enemy.shield / enemy.maxShield).toFloat().coerceIn(0f, 1f)
            drawRoundRect(
                brush = Brush.horizontalGradient(listOf(Color(0xFF0891B2), Color(0xFF67E8F9))),
                topLeft = Offset(0f, barHeight),
                size = Size(size.width * shieldRatio, shieldBarHeight),
                cornerRadius = CornerRadius(shieldBarHeight / 2f),
            )
        }

        val factor = minOf(size.width, size.height - totalBarHeight) / 64f
        withTransform({
            translate(0f, totalBarHeight)
            scale(factor, factor)
        }) {
            sprite.draw(this, color, accent, elapsedSeconds, isFiring = false)
            if (enemy.slowUntil > elapsedSeconds) {
                drawCircle(
                    color = Color(0xFF67E8F9).copy(alpha = 0.72f),
                    radius = 26f,
                    center = Offset(32f, 32f),
                    style = Stroke(
                        width = 1.5f,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 3f)),
                        cap = StrokeCap.Round,
                    ),
                )
            }
            if (isFrozen) {
                drawCircle(Color(0xFFCFFAFE).copy(alpha = 0.85f), 27f, Offset(32f, 32f), style = Stroke(1.8f))
                repeat(6) { index ->
                    val angle = index * Math.PI / 3.0
                    drawLine(
                        color = Color(0xFFECFEFF),
                        start = Offset(32f, 32f),
                        end = Offset(
                            32f + kotlin.math.cos(angle).toFloat() * 25f,
                            32f + kotlin.math.sin(angle).toFloat() * 25f,
                        ),
                        strokeWidth = 1.2f,
                        cap = StrokeCap.Round,
                    )
                }
            }
            enemy.damageOverTime.forEachIndexed { index, effect ->
                val center = Offset(23f + index * 9f, 7f)
                val effectColor = if (effect.type == DamageOverTimeType.BURN) {
                    Color(0xFFFB923C)
                } else {
                    Color(0xFF84CC16)
                }
                drawCircle(Color(0xFF02040A), 4f, center)
                drawCircle(effectColor, 2.7f, center)
                drawCircle(Color.White.copy(alpha = 0.7f), 0.8f, center - Offset(0.7f, 0.7f))
            }
        }
    }
}
