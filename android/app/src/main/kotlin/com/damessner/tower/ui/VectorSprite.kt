package com.damessner.tower.ui

import android.content.Context
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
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
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalContext
import androidx.core.graphics.PathParser
import kotlinx.serialization.Serializable
import kotlinx.serialization.builtins.MapSerializer
import kotlinx.serialization.builtins.serializer
import kotlinx.serialization.json.Json
import kotlin.math.sin

@Serializable
data class SpriteScene(val shapes: List<SpriteShape>)

@Serializable
data class SpriteShape(
    val type: String,
    val d: String? = null,
    val cx: Float? = null,
    val cy: Float? = null,
    val r: Float? = null,
    val rx: Float? = null,
    val ry: Float? = null,
    val x: Float? = null,
    val y: Float? = null,
    val width: Float? = null,
    val height: Float? = null,
    val x1: Float? = null,
    val y1: Float? = null,
    val x2: Float? = null,
    val y2: Float? = null,
    val fill: String? = null,
    val stroke: String? = null,
    val strokeWidth: Float = 0f,
    val opacity: Float = 1f,
    val dash: List<Float>? = null,
    val rotate: Float = 0f,
    val pivot: List<Float>? = null,
    val motion: String? = null,
    val phase: Float = 0f,
    val lineCap: String = "butt",
    val lineJoin: String = "miter",
)

object SpriteCatalog {
    private val json = Json { ignoreUnknownKeys = true }
    private var scenes: Map<String, SpriteScene>? = null

    fun get(context: Context, id: String): SpriteScene {
        scenes?.let { return it.getValue(id) }
        return synchronized(this) {
            val loaded = scenes ?: context.applicationContext.assets.open("sprites.json").bufferedReader().use { reader ->
                json.decodeFromString(
                    MapSerializer(String.serializer(), SpriteScene.serializer()),
                    reader.readText(),
                )
            }.also { scenes = it }
            loaded.getValue(id)
        }
    }
}

private data class CompiledShape(val shape: SpriteShape, val path: Path?)

class CompiledSprite(scene: SpriteScene) {
    private val shapes = scene.shapes.map { shape ->
        CompiledShape(
            shape = shape,
            path = if (shape.type == "path") {
                PathParser.createPathFromPathData(shape.d.orEmpty()).asComposePath()
            } else {
                null
            },
        )
    }

    fun draw(
        scope: DrawScope,
        color: Color,
        accent: Color,
        elapsedSeconds: Double,
        isFiring: Boolean,
    ) {
        with(scope) {
            shapes.forEach { compiled ->
                val shape = compiled.shape
                val pivot = shape.pivot?.let { Offset(it[0], it[1]) } ?: Offset(32f, 32f)
                withTransform({
                    if (shape.rotate != 0f) rotate(shape.rotate, pivot)
                    when (shape.motion) {
                        "spin" -> rotate((elapsedSeconds * 72.0 + shape.phase * 20f).toFloat(), pivot)
                        "spin-slow" -> rotate((elapsedSeconds * 18.0 - shape.phase * 10f).toFloat(), pivot)
                        "pulse" -> {
                            val scale = 1f + sin(elapsedSeconds * 4.0 + shape.phase).toFloat() * 0.05f
                            scale(scale, scale, pivot)
                        }
                        "bob" -> translate(0f, sin(elapsedSeconds * 3.0 + shape.phase).toFloat() * 1.5f)
                        "recoil" -> if (isFiring) translate(-3f, 0f)
                    }
                }) {
                    drawShape(compiled, color, accent, shape.opacity)
                }
            }
        }
    }
}

@Composable
fun rememberVectorSprite(id: String): CompiledSprite {
    val context = LocalContext.current.applicationContext
    val scene = remember(context, id) { SpriteCatalog.get(context, id) }
    return remember(scene) { CompiledSprite(scene) }
}

private fun DrawScope.drawShape(compiled: CompiledShape, color: Color, accent: Color, opacity: Float) {
    val shape = compiled.shape
    val fill = shape.fill.resolveColor(color, accent)?.withOpacity(opacity)
    val stroke = shape.stroke.resolveColor(color, accent)?.withOpacity(opacity)
    val strokeStyle = Stroke(
        width = shape.strokeWidth,
        cap = when (shape.lineCap) {
            "round" -> StrokeCap.Round
            "square" -> StrokeCap.Square
            else -> StrokeCap.Butt
        },
        join = when (shape.lineJoin) {
            "round" -> StrokeJoin.Round
            "bevel" -> StrokeJoin.Bevel
            else -> StrokeJoin.Miter
        },
        pathEffect = shape.dash?.let { PathEffect.dashPathEffect(it.toFloatArray()) },
    )

    when (shape.type) {
        "path" -> {
            val path = compiled.path ?: return
            if (fill != null) drawPath(path, fill)
            if (stroke != null && shape.strokeWidth > 0f) drawPath(path, stroke, style = strokeStyle)
        }
        "circle" -> {
            val center = Offset(shape.cx ?: 0f, shape.cy ?: 0f)
            val radius = shape.r ?: 0f
            if (fill != null) drawCircle(fill, radius, center)
            if (stroke != null && shape.strokeWidth > 0f) {
                drawCircle(stroke, radius, center, style = strokeStyle)
            }
        }
        "ellipse" -> {
            val rx = shape.rx ?: 0f
            val ry = shape.ry ?: 0f
            val topLeft = Offset((shape.cx ?: 0f) - rx, (shape.cy ?: 0f) - ry)
            val size = Size(rx * 2f, ry * 2f)
            if (fill != null) drawOval(fill, topLeft, size)
            if (stroke != null && shape.strokeWidth > 0f) {
                drawOval(stroke, topLeft, size, style = strokeStyle)
            }
        }
        "rect" -> {
            val topLeft = Offset(shape.x ?: 0f, shape.y ?: 0f)
            val size = Size(shape.width ?: 0f, shape.height ?: 0f)
            val corner = CornerRadius(shape.rx ?: 0f)
            if (fill != null) drawRoundRect(fill, topLeft, size, corner)
            if (stroke != null && shape.strokeWidth > 0f) {
                drawRoundRect(stroke, topLeft, size, corner, style = strokeStyle)
            }
        }
        "line" -> if (stroke != null && shape.strokeWidth > 0f) {
            drawLine(
                color = stroke,
                start = Offset(shape.x1 ?: 0f, shape.y1 ?: 0f),
                end = Offset(shape.x2 ?: 0f, shape.y2 ?: 0f),
                strokeWidth = shape.strokeWidth,
                cap = strokeStyle.cap,
                pathEffect = strokeStyle.pathEffect,
            )
        }
    }
}

private fun String?.resolveColor(color: Color, accent: Color): Color? = when (this) {
    null, "none" -> null
    "color" -> color
    "accent" -> accent
    "light" -> lerp(accent, Color.White, 0.65f)
    "dark" -> Color(0xFF070D1A)
    "shadow" -> Color(0xFF02040A)
    "steel" -> Color(0xFF94A3B8)
    "steelDark" -> Color(0xFF334155)
    "white" -> Color.White
    else -> parseColor(this)
}

private fun Color.withOpacity(opacity: Float): Color = copy(alpha = alpha * opacity)
