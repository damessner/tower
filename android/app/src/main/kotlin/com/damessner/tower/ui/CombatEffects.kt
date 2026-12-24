package com.damessner.tower.ui

import androidx.compose.foundation.Canvas
import androidx.compose.material3.MaterialTheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import com.damessner.tower.core.engine.GameEngine
import com.damessner.tower.core.engine.GamePosition
import com.damessner.tower.core.engine.GameState
import com.damessner.tower.core.engine.VisualEffectType
import kotlin.math.cos
import kotlin.math.sin
import kotlin.math.sqrt

@Composable
fun CombatEffects(
    snapshot: GameState,
    engine: GameEngine,
    modifier: Modifier = Modifier,
) {
    val defaultColor = MaterialTheme.colorScheme.primary
    Canvas(modifier) {
        val cellWidth = size.width / 16f
        val cellHeight = size.height / 10f

        fun offset(position: GamePosition): Offset = Offset(
            (position.x.toFloat() + 0.5f) * cellWidth,
            (position.y.toFloat() + 0.5f) * cellHeight,
        )

        fun interpolated(start: Offset, end: Offset, fraction: Float): Offset = Offset(
            start.x + (end.x - start.x) * fraction,
            start.y + (end.y - start.y) * fraction,
        )

        snapshot.visualEffects.forEach { effect ->
            if (snapshot.elapsedSeconds < effect.startedAt || effect.duration <= 0.0) return@forEach
            val progress = ((snapshot.elapsedSeconds - effect.startedAt) / effect.duration)
                .toFloat()
                .coerceIn(0f, 1f)
            val fade = 1f - progress
            val start = offset(effect.start)
            val end = offset(effect.end)
            val tower = effect.towerId?.let { id -> snapshot.towers.firstOrNull { it.id == id } }
            val color = tower?.let { parseColor(engine.towerDefinition(it.definitionId).color) } ?: defaultColor
            val enemy = effect.enemyId?.let { id -> snapshot.enemies.firstOrNull { it.id == id } }
            val enemyColor = enemy?.let { parseColor(engine.enemyDefinition(it.definitionId).color) } ?: Color(0xFFFBBF24)
            val radius = (effect.radius * cellWidth).toFloat()

            when (effect.type) {
                VisualEffectType.PROJECTILE, VisualEffectType.METEOR -> {
                    val meteor = effect.type == VisualEffectType.METEOR
                    val shotColor = if (meteor) Color(0xFFFB923C) else color
                    val current = interpolated(start, end, progress)
                    val trail = interpolated(start, end, (progress - if (meteor) 0.45f else 0.3f).coerceAtLeast(0f))
                    drawLine(
                        color = shotColor.copy(alpha = 0.20f * fade),
                        start = trail,
                        end = current,
                        strokeWidth = if (meteor) 11.dp.toPx() else 7.dp.toPx(),
                        cap = StrokeCap.Round,
                    )
                    drawLine(
                        color = shotColor.copy(alpha = 0.88f * fade),
                        start = trail,
                        end = current,
                        strokeWidth = if (meteor) 4.dp.toPx() else 2.5.dp.toPx(),
                        cap = StrokeCap.Round,
                    )
                    drawCircle(shotColor.copy(alpha = 0.22f * fade), if (meteor) 10.dp.toPx() else 6.dp.toPx(), current)
                    drawCircle(Color.White.copy(alpha = fade), if (meteor) 3.5.dp.toPx() else 2.2.dp.toPx(), current)
                }
                VisualEffectType.SPLASH -> {
                    val currentRadius = radius * progress
                    drawCircle(color.copy(alpha = 0.13f * fade), currentRadius, end)
                    drawCircle(
                        color = color.copy(alpha = 0.85f * fade),
                        radius = currentRadius,
                        center = end,
                        style = Stroke(2.dp.toPx() * fade + 0.5f),
                    )
                    repeat(10) { index ->
                        val angle = index * Math.PI * 2.0 / 10.0 + effect.id * 0.37
                        val distance = currentRadius * (0.45f + 0.55f * progress)
                        val particle = Offset(
                            end.x + cos(angle).toFloat() * distance,
                            end.y + sin(angle).toFloat() * distance,
                        )
                        drawCircle(color.copy(alpha = fade), (3.2f * fade + 0.5f).dp.toPx(), particle)
                    }
                }
                VisualEffectType.CHAIN -> {
                    val path = Path()
                    path.moveTo(start.x, start.y)
                    val dx = end.x - start.x
                    val dy = end.y - start.y
                    val length = sqrt(dx * dx + dy * dy).coerceAtLeast(1f)
                    val normal = Offset(-dy / length, dx / length)
                    for (index in 1..6) {
                        val fraction = index / 6f
                        val base = interpolated(start, end, fraction)
                        val jitter = sin(effect.id * 1.7 + index * 2.3).toFloat() * 8.dp.toPx() * sin(fraction * Math.PI).toFloat()
                        val point = base + normal * jitter
                        path.lineTo(point.x, point.y)
                    }
                    drawPath(path, color.copy(alpha = 0.20f * fade), style = Stroke(8.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
                    drawPath(path, color.copy(alpha = 0.85f * fade), style = Stroke(3.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
                    drawPath(path, Color.White.copy(alpha = 0.9f * fade), style = Stroke(1.2.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round))
                    drawCircle(Color.White.copy(alpha = fade), 3.dp.toPx(), end)
                }
                VisualEffectType.BEAM -> {
                    drawLine(color.copy(alpha = 0.16f * fade), start, end, 12.dp.toPx(), StrokeCap.Round)
                    drawLine(color.copy(alpha = 0.72f * fade), start, end, 5.dp.toPx(), StrokeCap.Round)
                    drawLine(Color.White.copy(alpha = 0.95f * fade), start, end, 1.6.dp.toPx(), StrokeCap.Round)
                    drawCircle(color.copy(alpha = 0.25f * fade), 12.dp.toPx() * fade, end)
                    drawCircle(Color.White.copy(alpha = fade), 3.dp.toPx(), end)
                }
                VisualEffectType.FREEZE -> {
                    val currentRadius = radius * (0.35f + 0.65f * progress)
                    drawCircle(Color(0xFF67E8F9).copy(alpha = 0.09f * fade), currentRadius, end)
                    drawCircle(
                        color = Color(0xFFCFFAFE).copy(alpha = 0.85f * fade),
                        radius = currentRadius,
                        center = end,
                        style = Stroke(2.dp.toPx()),
                    )
                    repeat(6) { index ->
                        val angle = index * Math.PI / 3.0 + progress * 0.5
                        val direction = Offset(cos(angle).toFloat(), sin(angle).toFloat())
                        val tip = end + direction * currentRadius * 0.85f
                        drawLine(Color(0xFFECFEFF).copy(alpha = fade), end, tip, 1.5.dp.toPx(), StrokeCap.Round)
                        val branch = interpolated(end, tip, 0.65f)
                        drawLine(
                            Color(0xFFECFEFF).copy(alpha = fade),
                            branch,
                            branch + Offset(-direction.y, direction.x) * 5.dp.toPx(),
                            1.dp.toPx(),
                            StrokeCap.Round,
                        )
                    }
                }
                VisualEffectType.GRAVITY -> {
                    repeat(3) { ring ->
                        val ringProgress = (progress + ring * 0.22f) % 1f
                        drawCircle(
                            color = color.copy(alpha = (1f - ringProgress) * 0.65f),
                            radius = radius * (1f - ringProgress),
                            center = start,
                            style = Stroke(
                                width = 2.dp.toPx(),
                                pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 4f)),
                            ),
                        )
                    }
                    repeat(9) { index ->
                        val angle = index * Math.PI * 2.0 / 9.0 + progress * 2.0
                        val distance = radius * (1f - progress)
                        val particle = Offset(
                            start.x + cos(angle).toFloat() * distance,
                            start.y + sin(angle).toFloat() * distance,
                        )
                        drawCircle(color.copy(alpha = fade), 2.5.dp.toPx(), particle)
                    }
                    drawCircle(Color(0xFF050816).copy(alpha = 0.75f * fade), 8.dp.toPx() * fade, start)
                }
                VisualEffectType.TIME_BUBBLE -> {
                    val currentRadius = radius * (0.94f + sin(progress * Math.PI).toFloat() * 0.06f)
                    drawCircle(Color(0xFFFBBF24).copy(alpha = 0.06f * fade), currentRadius, start)
                    drawCircle(
                        color = Color(0xFFFDE68A).copy(alpha = 0.8f * fade),
                        radius = currentRadius,
                        center = start,
                        style = Stroke(
                            width = 2.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 4f)),
                            cap = StrokeCap.Round,
                        ),
                    )
                    repeat(12) { index ->
                        val angle = index * Math.PI * 2.0 / 12.0
                        val direction = Offset(cos(angle).toFloat(), sin(angle).toFloat())
                        drawLine(
                            Color(0xFFFDE68A).copy(alpha = fade),
                            start + direction * currentRadius * 0.82f,
                            start + direction * currentRadius * 0.92f,
                            1.4.dp.toPx(),
                            StrokeCap.Round,
                        )
                    }
                    val handAngle = progress * Math.PI * 2.0
                    drawLine(
                        Color.White.copy(alpha = fade),
                        start,
                        start + Offset(cos(handAngle).toFloat(), sin(handAngle).toFloat()) * currentRadius * 0.55f,
                        2.dp.toPx(),
                        StrokeCap.Round,
                    )
                    drawCircle(Color(0xFFFBBF24), 3.dp.toPx(), start)
                }
                VisualEffectType.SLOW -> {
                    val currentRadius = radius * (0.75f + 0.25f * progress)
                    drawCircle(
                        color = Color(0xFF67E8F9).copy(alpha = 0.8f * fade),
                        radius = currentRadius,
                        center = end,
                        style = Stroke(
                            width = 2.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 3f)),
                            cap = StrokeCap.Round,
                        ),
                    )
                }
                VisualEffectType.BURN, VisualEffectType.POISON -> {
                    val burning = effect.type == VisualEffectType.BURN
                    val effectColor = if (burning) Color(0xFFFB923C) else Color(0xFF84CC16)
                    repeat(7) { index ->
                        val life = (progress * 1.35f + index * 0.17f) % 1f
                        val particle = Offset(
                            end.x + sin(effect.id * 0.7 + index * 1.9).toFloat() * 10.dp.toPx(),
                            end.y - life * 30.dp.toPx(),
                        )
                        val alpha = (1f - life) * fade
                        if (burning) {
                            drawCircle(effectColor.copy(alpha = alpha), (1f + 3f * (1f - life)).dp.toPx(), particle)
                            drawCircle(Color(0xFFFDE68A).copy(alpha = alpha * 0.7f), 1.2.dp.toPx(), particle)
                        } else {
                            drawCircle(
                                color = effectColor.copy(alpha = alpha),
                                radius = (2f + 3f * (1f - life)).dp.toPx(),
                                center = particle,
                                style = Stroke(1.2.dp.toPx()),
                            )
                        }
                    }
                }
                VisualEffectType.HIT -> {
                    repeat(8) { index ->
                        val angle = index * Math.PI * 2.0 / 8.0
                        val direction = Offset(cos(angle).toFloat(), sin(angle).toFloat())
                        drawLine(
                            color = Color(0xFFFEF3C7).copy(alpha = fade),
                            start = end + direction * (4.dp.toPx() + 5.dp.toPx() * progress),
                            end = end + direction * (5.dp.toPx() + 15.dp.toPx() * progress),
                            strokeWidth = 1.8.dp.toPx(),
                            cap = StrokeCap.Round,
                        )
                    }
                    drawCircle(color.copy(alpha = 0.22f * fade), 10.dp.toPx() * fade, end)
                }
                VisualEffectType.SHIELD_HIT -> {
                    val currentRadius = 10.dp.toPx() + 22.dp.toPx() * progress
                    val hex = Path()
                    repeat(6) { index ->
                        val angle = index * Math.PI / 3.0
                        val point = Offset(
                            end.x + cos(angle).toFloat() * currentRadius,
                            end.y + sin(angle).toFloat() * currentRadius,
                        )
                        if (index == 0) hex.moveTo(point.x, point.y) else hex.lineTo(point.x, point.y)
                    }
                    hex.close()
                    drawPath(hex, Color(0xFF67E8F9).copy(alpha = 0.08f * fade))
                    drawPath(hex, Color(0xFFCFFAFE).copy(alpha = 0.9f * fade), style = Stroke(2.dp.toPx()))
                }
                VisualEffectType.DEATH -> {
                    repeat(12) { index ->
                        val angle = index * Math.PI * 2.0 / 12.0 + effect.id * 0.21
                        val distance = 28.dp.toPx() * progress
                        val particle = Offset(
                            end.x + cos(angle).toFloat() * distance,
                            end.y + sin(angle).toFloat() * distance + 8.dp.toPx() * progress,
                        )
                        drawCircle(enemyColor.copy(alpha = fade), (3.5f * fade + 0.5f).dp.toPx(), particle)
                    }
                    drawCircle(
                        color = enemyColor.copy(alpha = 0.65f * fade),
                        radius = 8.dp.toPx() + 22.dp.toPx() * progress,
                        center = end,
                        style = Stroke(2.dp.toPx() * fade),
                    )
                }
                VisualEffectType.EVADE -> {
                    drawCircle(
                        color = Color(0xFFCBD5E1).copy(alpha = 0.65f * fade),
                        radius = 10.dp.toPx() + 9.dp.toPx() * progress,
                        center = end,
                        style = Stroke(
                            width = 1.5.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 3f)),
                        ),
                    )
                }
                VisualEffectType.BLINK -> {
                    val blinkColor = enemy?.let { parseColor(engine.enemyDefinition(it.definitionId).color) } ?: Color(0xFFD946EF)
                    drawLine(
                        color = blinkColor.copy(alpha = 0.65f * fade),
                        start = start,
                        end = end,
                        strokeWidth = 3.dp.toPx(),
                        cap = StrokeCap.Round,
                        pathEffect = PathEffect.dashPathEffect(floatArrayOf(5f, 4f)),
                    )
                    drawCircle(blinkColor.copy(alpha = fade * 0.6f), 12.dp.toPx() * (1f - progress), start, style = Stroke(2.dp.toPx()))
                    drawCircle(blinkColor.copy(alpha = fade), 5.dp.toPx() + 18.dp.toPx() * progress, end, style = Stroke(2.dp.toPx()))
                    drawCircle(Color.White.copy(alpha = fade), 3.dp.toPx(), end)
                }
                VisualEffectType.SPAWN -> {
                    val currentRadius = 5.dp.toPx() + 25.dp.toPx() * progress
                    drawCircle(enemyColor.copy(alpha = 0.10f * fade), currentRadius, start)
                    drawCircle(enemyColor.copy(alpha = 0.85f * fade), currentRadius, start, style = Stroke(2.dp.toPx()))
                    drawCircle(
                        color = Color.White.copy(alpha = 0.65f * fade),
                        radius = currentRadius * 0.55f,
                        center = start,
                        style = Stroke(
                            width = 1.2.dp.toPx(),
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 3f)),
                        ),
                    )
                }
                VisualEffectType.LEAK -> {
                    val leakColor = Color(0xFFFB7185)
                    drawCircle(leakColor.copy(alpha = 0.75f * fade), 10.dp.toPx() + 30.dp.toPx() * progress, start, style = Stroke(3.dp.toPx() * fade))
                    repeat(8) { index ->
                        val angle = index * Math.PI * 2.0 / 8.0
                        val direction = Offset(cos(angle).toFloat(), sin(angle).toFloat())
                        drawLine(
                            leakColor.copy(alpha = fade),
                            start + direction * 8.dp.toPx(),
                            start + direction * (12.dp.toPx() + 25.dp.toPx() * progress),
                            2.dp.toPx(),
                            StrokeCap.Round,
                        )
                    }
                }
            }
        }
    }
}
