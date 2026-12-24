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
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.core.graphics.PathParser
import com.damessner.tower.core.model.TowerDefinition

@Composable
fun TowerSprite(tower: TowerDefinition, modifier: Modifier = Modifier) {
    val artwork = remember(tower) { TowerArtwork(tower) }
    Canvas(modifier) {
        val factor = minOf(size.width, size.height) / SPRITE_SIZE
        withTransform({ scale(factor, factor) }) {
            artwork.draw(this)
        }
    }
}

private class TowerArtwork(private val tower: TowerDefinition) {
    private val color = parseColor(tower.color)
    private val accent = parseColor(tower.accent)
    private val dark = Color(0xFF0B1120)

    private val paths: Map<String, Path> = when (tower.id) {
        "arrow" -> mapOf("body" to svgPath("M32 12 L45 33 L37 33 L37 50 L27 50 L27 33 L19 33 Z"))
        "frost" -> mapOf(
            "outer" to polygon(listOf(Offset(32f, 8f), Offset(45f, 30f), Offset(32f, 54f), Offset(19f, 30f))),
            "inner" to polygon(listOf(Offset(32f, 18f), Offset(39f, 30f), Offset(32f, 44f), Offset(25f, 30f))),
        )
        "mortar" -> mapOf("body" to svgPath("M23 40 L27 15 Q32 8 37 15 L41 40 Z"))
        "flame" -> mapOf(
            "outer" to svgPath("M32 7 C36 17 46 21 45 33 C44 44 39 51 32 55 C24 52 18 45 19 34 C20 26 26 22 27 13 C30 19 33 22 35 26 C37 18 34 12 32 7 Z"),
            "inner" to svgPath("M32 28 C36 34 39 37 37 44 C36 48 34 50 32 51 C28 49 25 45 26 40 C27 35 31 34 32 28 Z"),
        )
        "venom" -> mapOf("body" to svgPath("M32 7 C28 16 15 29 15 40 C15 50 23 56 32 56 C41 56 49 50 49 40 C49 29 36 16 32 7 Z"))
        "glacier" -> mapOf(
            "left" to polygon(listOf(Offset(14f, 26f), Offset(23f, 20f), Offset(26f, 40f), Offset(17f, 48f), Offset(10f, 38f))),
            "right" to polygon(listOf(Offset(50f, 26f), Offset(41f, 20f), Offset(38f, 40f), Offset(47f, 48f), Offset(54f, 38f))),
            "center" to polygon(listOf(Offset(32f, 6f), Offset(43f, 29f), Offset(32f, 56f), Offset(21f, 29f))),
            "inner" to polygon(listOf(Offset(32f, 17f), Offset(38f, 29f), Offset(32f, 44f), Offset(26f, 29f))),
        )
        "storm" -> mapOf(
            "cloud" to svgPath("M16 34 C8 34 8 22 17 22 C18 12 32 10 37 19 C48 15 55 25 50 33 C48 37 44 38 40 38 H20 C18 38 17 36 16 34 Z"),
            "bolt" to svgPath("M33 34 L24 47 H31 L28 57 L43 40 H35 L40 34 Z"),
        )
        "prism" -> mapOf("body" to polygon(listOf(Offset(32f, 11f), Offset(49f, 45f), Offset(15f, 45f))))
        "railgun" -> mapOf("chevron" to svgPath("M38 19 L47 32 L38 45"))
        else -> emptyMap()
    }

    fun draw(scope: DrawScope) {
        with(scope) {
            drawCircle(dark, 26f, Offset(32f, 32f))
            drawCircle(color, 26f, Offset(32f, 32f), style = Stroke(2f))
            drawCircle(color.copy(alpha = 0.12f), 20f, Offset(32f, 32f))

            when (tower.id) {
                "arrow" -> {
                    drawPath(paths.getValue("body"), color)
                    drawPath(paths.getValue("body"), accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                }
                "cannon" -> {
                    drawRoundRect(color, Offset(25f, 9f), Size(14f, 28f), CornerRadius(4f))
                    drawCircle(accent, 6f, Offset(32f, 11f))
                    drawCircle(color.copy(alpha = 0.45f), 11f, Offset(32f, 41f))
                    drawCircle(accent, 11f, Offset(32f, 41f), style = Stroke(1.5f))
                }
                "frost" -> {
                    drawPath(paths.getValue("outer"), color.copy(alpha = 0.85f))
                    drawPath(paths.getValue("outer"), accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawPath(paths.getValue("inner"), accent.copy(alpha = 0.9f))
                }
                "tesla" -> {
                    drawLine(color, Offset(32f, 32f), Offset(32f, 12f), 3f, StrokeCap.Round)
                    drawLine(color, Offset(32f, 32f), Offset(15f, 42f), 3f, StrokeCap.Round)
                    drawLine(color, Offset(32f, 32f), Offset(49f, 42f), 3f, StrokeCap.Round)
                    drawCircle(color.copy(alpha = 0.35f), 12f, Offset(32f, 30f))
                    drawCircle(accent, 7f, Offset(32f, 30f))
                }
                "mortar" -> {
                    drawPath(paths.getValue("body"), color)
                    drawPath(paths.getValue("body"), accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawOval(accent, Offset(25f, 11f), Size(14f, 8f))
                    drawCircle(color.copy(alpha = 0.45f), 9f, Offset(32f, 43f))
                    drawCircle(accent, 9f, Offset(32f, 43f), style = Stroke(1.5f))
                    drawCircle(accent, 3f, Offset(32f, 43f))
                }
                "flame" -> {
                    drawPath(paths.getValue("outer"), color)
                    drawPath(paths.getValue("outer"), accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawPath(paths.getValue("inner"), accent)
                }
                "sniper" -> {
                    drawLine(dark, Offset(14f, 48f), Offset(50f, 12f), 10f, StrokeCap.Round)
                    drawLine(color, Offset(14f, 48f), Offset(50f, 12f), 6f, StrokeCap.Round)
                    drawLine(accent, Offset(43f, 19f), Offset(52f, 10f), 3f, StrokeCap.Round)
                    drawCircle(dark, 9f, Offset(32f, 32f))
                    drawCircle(accent, 9f, Offset(32f, 32f), style = Stroke(2f))
                    drawLine(color, Offset(32f, 20f), Offset(32f, 44f), 1.5f)
                    drawLine(color, Offset(20f, 32f), Offset(44f, 32f), 1.5f)
                    drawCircle(accent, 2.5f, Offset(32f, 32f))
                }
                "venom" -> {
                    drawPath(paths.getValue("body"), color)
                    drawPath(paths.getValue("body"), accent, style = Stroke(1.5f))
                    drawCircle(accent.copy(alpha = 0.9f), 4f, Offset(26f, 39f))
                    drawCircle(accent.copy(alpha = 0.75f), 3f, Offset(37f, 45f))
                    drawCircle(accent.copy(alpha = 0.85f), 2.5f, Offset(36f, 32f))
                }
                "glacier" -> {
                    drawPath(paths.getValue("left"), color.copy(alpha = 0.65f))
                    drawPath(paths.getValue("right"), color.copy(alpha = 0.65f))
                    drawPath(paths.getValue("center"), color)
                    listOf("left", "right", "center").forEach { name ->
                        drawPath(paths.getValue(name), accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    }
                    drawPath(paths.getValue("inner"), accent)
                }
                "storm" -> {
                    drawPath(paths.getValue("cloud"), color)
                    drawPath(paths.getValue("cloud"), accent, style = Stroke(1.5f, join = StrokeJoin.Round))
                    drawPath(paths.getValue("bolt"), accent)
                    drawPath(paths.getValue("bolt"), dark, style = Stroke(1f, join = StrokeJoin.Round))
                }
                "prism" -> {
                    drawLine(accent, Offset(7f, 31f), Offset(25f, 31f), 3f, StrokeCap.Round)
                    drawLine(color, Offset(39f, 31f), Offset(57f, 20f), 2.5f, StrokeCap.Round)
                    drawLine(color, Offset(39f, 34f), Offset(58f, 34f), 2.5f, StrokeCap.Round)
                    drawLine(color, Offset(39f, 37f), Offset(57f, 48f), 2.5f, StrokeCap.Round)
                    drawPath(paths.getValue("body"), color.copy(alpha = 0.25f))
                    drawPath(paths.getValue("body"), color, style = Stroke(2f, join = StrokeJoin.Round))
                    drawCircle(accent, 4f, Offset(32f, 32f))
                }
                "drone" -> {
                    val rotors = listOf(
                        Offset(15f, 15f), Offset(49f, 15f), Offset(15f, 49f), Offset(49f, 49f),
                    )
                    rotors.forEach { rotor ->
                        drawLine(color, Offset(32f, 32f), rotor, 3f, StrokeCap.Round)
                    }
                    rotors.forEach { rotor ->
                        drawCircle(dark, 7f, rotor)
                        drawCircle(color, 7f, rotor, style = Stroke(3f))
                        drawCircle(accent, 2f, rotor)
                    }
                    drawCircle(color, 8f, Offset(32f, 32f))
                    drawCircle(accent, 8f, Offset(32f, 32f), style = Stroke(2f))
                    drawCircle(dark, 3f, Offset(32f, 32f))
                }
                "singularity" -> {
                    drawCircle(color.copy(alpha = 0.2f), 16f, Offset(32f, 32f))
                    rotate(degrees = -30f, pivot = Offset(32f, 32f)) {
                        drawOval(
                            color = color,
                            topLeft = Offset(9f, 23f),
                            size = Size(46f, 18f),
                            style = Stroke(2.5f),
                        )
                    }
                    drawCircle(Color(0xFF050816), 10f, Offset(32f, 32f))
                    drawCircle(accent, 10f, Offset(32f, 32f), style = Stroke(2f))
                    drawCircle(color, 4f, Offset(32f, 32f))
                    drawCircle(accent, 3f, Offset(49f, 20f))
                }
                "railgun" -> {
                    drawRoundRect(color, Offset(9f, 23f), Size(24f, 18f), CornerRadius(4f))
                    drawRoundRect(
                        color = accent,
                        topLeft = Offset(9f, 23f),
                        size = Size(24f, 18f),
                        cornerRadius = CornerRadius(4f),
                        style = Stroke(1.5f),
                    )
                    drawLine(accent, Offset(31f, 26f), Offset(56f, 26f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(31f, 38f), Offset(56f, 38f), 3f, StrokeCap.Round)
                    drawPath(paths.getValue("chevron"), color, style = Stroke(3f, cap = StrokeCap.Round, join = StrokeJoin.Round))
                    drawCircle(dark, 4f, Offset(18f, 32f))
                }
                "inferno" -> {
                    drawLine(color.copy(alpha = 0.65f), Offset(10f, 52f), Offset(27f, 31f), 5f, StrokeCap.Round)
                    drawLine(color.copy(alpha = 0.65f), Offset(17f, 55f), Offset(33f, 35f), 5f, StrokeCap.Round)
                    drawCircle(color, 13f, Offset(40f, 23f))
                    drawCircle(accent, 13f, Offset(40f, 23f), style = Stroke(1.5f))
                    drawCircle(accent.copy(alpha = 0.9f), 5f, Offset(44f, 19f))
                    drawLine(accent, Offset(31f, 16f), Offset(35f, 10f), 2.5f, StrokeCap.Round)
                    drawLine(accent, Offset(48f, 32f), Offset(54f, 36f), 2.5f, StrokeCap.Round)
                }
                "chrono" -> {
                    drawCircle(dark, 19f, Offset(32f, 32f))
                    drawCircle(
                        color = color,
                        radius = 19f,
                        center = Offset(32f, 32f),
                        style = Stroke(
                            width = 3f,
                            pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 3f)),
                        ),
                    )
                    drawCircle(color.copy(alpha = 0.18f), 14f, Offset(32f, 32f))
                    drawCircle(accent, 14f, Offset(32f, 32f), style = Stroke(1f))
                    drawLine(accent, Offset(32f, 20f), Offset(32f, 32f), 3f, StrokeCap.Round)
                    drawLine(accent, Offset(32f, 32f), Offset(42f, 38f), 3f, StrokeCap.Round)
                    drawLine(color, Offset(32f, 14f), Offset(32f, 18f), 2f, StrokeCap.Round)
                    drawLine(color, Offset(50f, 32f), Offset(46f, 32f), 2f, StrokeCap.Round)
                    drawLine(color, Offset(32f, 50f), Offset(32f, 46f), 2f, StrokeCap.Round)
                    drawLine(color, Offset(14f, 32f), Offset(18f, 32f), 2f, StrokeCap.Round)
                    drawCircle(accent, 2.5f, Offset(32f, 32f))
                }
                else -> drawCircle(color, 14f, Offset(32f, 32f))
            }
        }
    }
}

private fun svgPath(pathData: String): Path =
    PathParser.createPathFromPathData(pathData).asComposePath()

private fun polygon(points: List<Offset>): Path = Path().apply {
    moveTo(points.first().x, points.first().y)
    points.drop(1).forEach { point -> lineTo(point.x, point.y) }
    close()
}

private const val SPRITE_SIZE = 64f
