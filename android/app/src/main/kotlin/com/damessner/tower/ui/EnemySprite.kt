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
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.asComposePath
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.unit.dp
import androidx.core.graphics.PathParser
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
) {
    val color = remember(definition) { parseColor(definition.color) }
    val accent = remember(definition) { parseColor(definition.accent) }
    val runnerPath = remember { enemySvgPath("M58 32 L12 16 L24 32 L12 48 Z") }
    val plowPath = remember { enemySvgPath("M50 21 L62 32 L50 43 Z") }
    val sandwormPath = remember { enemySvgPath("M8 43 C18 17 31 50 55 24") }
    val sandwormJaw = remember { enemySvgPath("M58 29 L63 32 L58 34 Z") }
    val yetiLeftHorn = remember { enemySvgPath("M14 23 L9 7 L25 18 Z") }
    val yetiRightHorn = remember { enemySvgPath("M39 18 L54 7 L49 25 Z") }
    val yetiBody = remember { enemySvgPath("M12 27 L18 20 L25 22 L32 16 L40 22 L48 21 L53 30 L49 36 L53 43 L44 46 L41 54 L31 50 L23 55 L18 47 L10 44 L14 36 Z") }
    val wispBody = remember { enemySvgPath("M32 6 C42 17 50 25 46 38 C43 48 36 52 32 58 C28 52 21 48 18 38 C14 26 22 17 32 6 Z") }
    val wispInner = remember { enemySvgPath("M32 20 C38 27 40 33 36 41 C34 45 32 47 32 47 C27 42 25 36 27 31 C29 27 31 24 32 20 Z") }
    val snowstalkerHead = remember { enemySvgPath("M40 24 L57 32 L40 42 L44 33 Z") }
    val snowstalkerTail = remember { enemySvgPath("M12 30 L4 20 L17 24") }
    val phantomBody = remember {
        enemySvgPath("M32 6 C44 6 50 17 50 30 L50 54 L42 48 L35 55 L28 48 L20 55 L14 48 L14 30 C14 17 20 6 32 6 Z")
    }
    val riftlingCore = remember { enemySvgPath("M32 5 L52 32 L32 59 L12 32 Z") }
    val riftlingInner = remember { enemySvgPath("M32 17 L43 32 L32 47 L21 32 Z") }

    Canvas(modifier) {
        val barHeight = 4.dp.toPx()
        val shieldBarHeight = if (enemy.maxShield > 0.0) 3.dp.toPx() else 0f
        val totalBarHeight = barHeight + shieldBarHeight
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
        if (shieldBarHeight > 0f) {
            val shieldRatio = (enemy.shield / enemy.maxShield).toFloat().coerceIn(0f, 1f)
            drawRoundRect(
                color = Color(0xFF0B1120),
                topLeft = Offset(0f, barHeight),
                size = Size(size.width, shieldBarHeight),
                cornerRadius = CornerRadius(shieldBarHeight / 2f),
            )
            drawRoundRect(
                color = Color(0xFF67E8F9),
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
                "scarab" -> {
                    drawLine(accent, Offset(20f, 23f), Offset(10f, 15f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(18f, 32f), Offset(7f, 32f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(20f, 41f), Offset(10f, 49f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(38f, 22f), Offset(42f, 12f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(40f, 42f), Offset(44f, 52f), 3f, StrokeCap.Round)
                    drawOval(color, Offset(13f, 20f), Size(32f, 24f))
                    drawOval(accent, Offset(13f, 20f), Size(32f, 24f), style = Stroke(1.5f))
                    drawLine(accent, Offset(29f, 21f), Offset(29f, 43f), 1.5f)
                    drawLine(accent, Offset(18f, 27f), Offset(29f, 32f), 1.5f)
                    drawLine(accent, Offset(29f, 32f), Offset(40f, 27f), 1.5f)
                    drawCircle(color, 7f, Offset(47f, 32f))
                    drawCircle(accent, 7f, Offset(47f, 32f), style = Stroke(1.5f))
                    drawCircle(Color(0xFF0B1120), 2f, Offset(50f, 29f))
                    drawCircle(Color(0xFF0B1120), 2f, Offset(50f, 35f))
                }
                "sandworm" -> {
                    drawPath(sandwormPath, color, style = Stroke(13f, cap = StrokeCap.Round))
                    drawPath(
                        sandwormPath,
                        accent,
                        style = Stroke(
                            width = 2f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 7f)),
                            cap = StrokeCap.Round,
                        ),
                    )
                    drawCircle(color, 8f, Offset(53f, 25f))
                    drawCircle(accent, 8f, Offset(53f, 25f), style = Stroke(1.5f))
                    drawCircle(Color(0xFF0B1120), 2.2f, Offset(57f, 22f))
                    drawPath(sandwormJaw, accent)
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
                "yeti" -> {
                    drawPath(yetiLeftHorn, accent)
                    drawPath(yetiRightHorn, accent)
                    drawPath(yetiBody, color)
                    drawPath(yetiBody, accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawOval(accent.copy(alpha = 0.9f), Offset(25f, 24f), Size(24f, 20f))
                    drawCircle(Color(0xFF0B1120), 2.5f, Offset(41f, 30f))
                    drawCircle(Color(0xFF0B1120), 2.5f, Offset(41f, 38f))
                }
                "wisp" -> {
                    drawCircle(color.copy(alpha = 0.12f), 25f, Offset(32f, 32f))
                    drawPath(wispBody, color.copy(alpha = 0.9f))
                    drawPath(wispBody, accent, style = Stroke(1.5f))
                    drawPath(wispInner, accent.copy(alpha = 0.8f))
                    drawCircle(Color(0xFF0B1120), 2.4f, Offset(38f, 29f))
                    drawCircle(Color(0xFF0B1120), 2.4f, Offset(38f, 36f))
                }
                "snowstalker" -> {
                    if (EnemyBehavior.SPEED_AURA in definition.behaviors) {
                        drawCircle(accent.copy(alpha = 0.25f), 26f, Offset(32f, 32f), style = Stroke(1.5f))
                    }
                    drawLine(color, Offset(12f, 29f), Offset(4f, 20f), 4f, StrokeCap.Round)
                    drawLine(color, Offset(18f, 42f), Offset(12f, 53f), 4f, StrokeCap.Round)
                    drawLine(color, Offset(34f, 43f), Offset(32f, 55f), 4f, StrokeCap.Round)
                    drawLine(color, Offset(43f, 40f), Offset(50f, 50f), 4f, StrokeCap.Round)
                    drawPath(snowstalkerTail, color)
                    drawOval(color, Offset(10f, 22f), Size(38f, 22f))
                    drawOval(accent, Offset(10f, 22f), Size(38f, 22f), style = Stroke(1.5f))
                    drawPath(snowstalkerHead, color)
                    drawPath(snowstalkerHead, accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawCircle(Color(0xFF0B1120), 2.3f, Offset(49f, 30f))
                    drawLine(accent.copy(alpha = 0.7f), Offset(18f, 27f), Offset(25f, 33f), 1.5f)
                    drawLine(accent.copy(alpha = 0.7f), Offset(25f, 33f), Offset(18f, 39f), 1.5f)
                }
                "phantom" -> {
                    drawCircle(color.copy(alpha = 0.12f), 25f, Offset(32f, 32f))
                    drawPath(phantomBody, color.copy(alpha = 0.9f))
                    drawPath(phantomBody, accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawOval(accent.copy(alpha = 0.35f), Offset(20f, 20f), Size(24f, 18f))
                    drawCircle(Color(0xFF0B1120), 2.5f, Offset(27f, 28f))
                    drawCircle(Color(0xFF0B1120), 2.5f, Offset(38f, 28f))
                    drawLine(accent, Offset(14f, 35f), Offset(6f, 42f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(50f, 35f), Offset(58f, 42f), 3f, StrokeCap.Round)
                }
                "riftling" -> {
                    if (EnemyBehavior.BLINKING in definition.behaviors) {
                        drawCircle(
                            color = accent.copy(alpha = 0.65f),
                            radius = 27f,
                            center = Offset(32f, 32f),
                            style = Stroke(
                                width = 1.5f,
                                pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 4f)),
                            ),
                        )
                    }
                    drawPath(riftlingCore, color.copy(alpha = 0.85f))
                    drawPath(riftlingCore, accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawPath(riftlingInner, accent.copy(alpha = 0.8f))
                    drawCircle(Color(0xFF0B1120), 5f, Offset(32f, 32f))
                    drawCircle(accent, 2f, Offset(32f, 32f))
                }
                "devourer" -> {
                    if (EnemyBehavior.SPAWNER in definition.behaviors) {
                        drawCircle(
                            color = accent.copy(alpha = 0.55f),
                            radius = 29f,
                            center = Offset(32f, 32f),
                            style = Stroke(
                                width = 1.5f,
                                pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 5f)),
                            ),
                        )
                    }
                    for (index in 0 until 12) {
                        rotate(degrees = index * 30f, pivot = Offset(32f, 32f)) {
                            drawLine(color, Offset(32f, 32f), Offset(32f, 7f), 5f, StrokeCap.Round)
                        }
                    }
                    drawCircle(color, 21f, Offset(32f, 32f))
                    drawCircle(accent, 21f, Offset(32f, 32f), style = Stroke(2f))
                    drawCircle(Color(0xFF050816), 13f, Offset(32f, 32f))
                    drawCircle(accent, 13f, Offset(32f, 32f), style = Stroke(2f))
                    for (index in 0 until 8) {
                        rotate(degrees = index * 45f, pivot = Offset(32f, 32f)) {
                            drawLine(accent, Offset(28f, 20f), Offset(32f, 25f), 2f, StrokeCap.Round)
                            drawLine(accent, Offset(36f, 20f), Offset(32f, 25f), 2f, StrokeCap.Round)
                        }
                    }
                    drawCircle(color.copy(alpha = 0.8f), 5f, Offset(32f, 32f))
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
            if (isFrozen) {
                drawCircle(Color(0xFFCFFAFE), 26f, Offset(32f, 32f), style = Stroke(2.5f))
            }
            enemy.damageOverTime.forEachIndexed { index, effect ->
                drawCircle(
                    if (effect.type == DamageOverTimeType.BURN) Color(0xFFFB923C) else Color(0xFF84CC16),
                    3f,
                    Offset(20f + index * 8f, 8f),
                )
            }
        }
    }
}

private fun enemySvgPath(pathData: String): Path =
    PathParser.createPathFromPathData(pathData).asComposePath()
