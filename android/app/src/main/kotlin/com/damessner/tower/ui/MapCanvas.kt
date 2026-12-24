package com.damessner.tower.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.damessner.tower.core.engine.PathGeometry
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameMap
import kotlin.math.atan2
import kotlin.math.min

data class RangeOverlay(val cell: Cell, val radius: Double, val color: Color)

@Composable
fun MapCanvas(
    map: GameMap,
    modifier: Modifier = Modifier,
    rangeOverlay: RangeOverlay? = null,
    onCellTap: ((Cell) -> Unit)? = null,
    elapsedSeconds: Double = 0.0,
    occupiedCells: Set<Cell> = emptySet(),
) {
    val textMeasurer = rememberTextMeasurer()
    val colors = remember(map) { MapColors.from(map) }
    val pathGeometry = remember(map) { PathGeometry(map.path) }
    val currentOnCellTap = rememberUpdatedState(onCellTap)
    val tapModifier = if (onCellTap == null) {
        Modifier
    } else {
        Modifier.pointerInput(map) {
            detectTapGestures { offset ->
                val cell = Cell(
                    x = (offset.x / size.width * GRID_COLUMNS).toInt().coerceIn(0, GRID_COLUMNS - 1),
                    y = (offset.y / size.height * GRID_ROWS).toInt().coerceIn(0, GRID_ROWS - 1),
                )
                currentOnCellTap.value?.invoke(cell)
            }
        }
    }

    Canvas(modifier.then(tapModifier)) {
        val cellWidth = size.width / GRID_COLUMNS
        val cellHeight = size.height / GRID_ROWS
        val unit = minOf(cellWidth, cellHeight)

        fun cellOffset(cell: Cell): Offset = Offset(
            (cell.x + 0.5f) * cellWidth,
            (cell.y + 0.5f) * cellHeight,
        )

        fun gridOffset(position: com.damessner.tower.core.engine.GamePosition): Offset = Offset(
            (position.x.toFloat() + 0.5f) * cellWidth,
            (position.y.toFloat() + 0.5f) * cellHeight,
        )

        drawRect(
            brush = Brush.verticalGradient(
                listOf(colors.fieldLight, colors.field, colors.fieldDark),
            ),
        )
        drawRect(
            brush = Brush.radialGradient(
                listOf(colors.accent.copy(alpha = 0.11f), Color.Transparent),
                center = Offset(size.width * 0.18f, size.height * 0.12f),
                radius = size.width * 0.72f,
            ),
        )

        for (row in 0 until GRID_ROWS) {
            for (column in 0 until GRID_COLUMNS) {
                val left = column * cellWidth
                val top = row * cellHeight
                if ((row + column) % 2 == 0) {
                    drawRect(
                        color = Color.White.copy(alpha = 0.018f),
                        topLeft = Offset(left, top),
                        size = Size(cellWidth, cellHeight),
                    )
                }
                val hash = (column * 73_856_093) xor (row * 19_349_663)
                if (hash % 4 == 0) {
                    val center = Offset(left + cellWidth * 0.5f, top + cellHeight * 0.5f)
                    when (map.id) {
                        "greenfield" -> {
                            drawLine(
                color = colors.accent.copy(alpha = 0.10f),
                                start = center + Offset(-3f, 3f),
                                end = center + Offset(-5f, -3f),
                                strokeWidth = 1f,
                                cap = StrokeCap.Round,
                            )
                            drawLine(
                                color = colors.accent.copy(alpha = 0.08f),
                                start = center + Offset(2f, 3f),
                                end = center + Offset(4f, -4f),
                                strokeWidth = 1f,
                                cap = StrokeCap.Round,
                            )
                        }
                        "desert" -> {
                            drawCircle(colors.accent.copy(alpha = 0.09f), 1.4f, center + Offset(-4f, 2f))
                            drawCircle(colors.accent.copy(alpha = 0.07f), 1f, center + Offset(4f, -2f))
                        }
                        "frostpeak" -> {
                            drawLine(colors.accent.copy(alpha = 0.10f), center + Offset(-3f, 0f), center + Offset(3f, 0f), 1f)
                            drawLine(colors.accent.copy(alpha = 0.10f), center + Offset(0f, -3f), center + Offset(0f, 3f), 1f)
                        }
                        else -> {
                            drawCircle(colors.accent.copy(alpha = 0.11f), 1.5f, center, style = Stroke(1f))
                        }
                    }
                }
            }
        }

        for (column in 1 until GRID_COLUMNS) {
            val x = column * cellWidth
            drawLine(colors.grid, Offset(x, 0f), Offset(x, size.height), 1f)
        }
        for (row in 1 until GRID_ROWS) {
            val y = row * cellHeight
            drawLine(colors.grid, Offset(0f, y), Offset(size.width, y), 1f)
        }

        val path = Path()
        map.path.forEachIndexed { index, cell ->
            val offset = cellOffset(cell)
            if (index == 0) path.moveTo(offset.x, offset.y) else path.lineTo(offset.x, offset.y)
        }
        val pathWidth = unit * 0.64f
        drawPath(
            path = path,
            color = Color.Black.copy(alpha = 0.50f),
            style = Stroke(pathWidth + 12.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
            path = path,
            color = colors.pathEdge,
            style = Stroke(pathWidth + 6.dp.toPx(), cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
            path = path,
            color = colors.path,
            style = Stroke(pathWidth, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
            path = path,
            color = colors.pathInner,
            style = Stroke(pathWidth * 0.72f, cap = StrokeCap.Round, join = StrokeJoin.Round),
        )
        drawPath(
            path = path,
            color = colors.accent.copy(alpha = 0.20f),
            style = Stroke(
                width = 1.4.dp.toPx(),
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(3f, 9f)),
                cap = StrokeCap.Round,
            ),
        )

        val markerSpacing = 2.0
        val travel = (elapsedSeconds * 0.72) % markerSpacing
        var distance = travel
        while (distance < pathGeometry.totalLength) {
            val position = pathGeometry.positionAt(distance)
            val ahead = pathGeometry.positionAt(min(pathGeometry.totalLength, distance + 0.12))
            val center = gridOffset(position)
            val next = gridOffset(ahead)
            val angle = atan2(next.y - center.y, next.x - center.x) * 180.0 / Math.PI
            rotate(degrees = angle.toFloat(), pivot = center) {
                drawLine(
                    color = colors.accent.copy(alpha = 0.48f),
                    start = center + Offset(-4f, -4f),
                    end = center + Offset(1f, 0f),
                    strokeWidth = 1.6f,
                    cap = StrokeCap.Round,
                )
                drawLine(
                    color = colors.accent.copy(alpha = 0.48f),
                    start = center + Offset(1f, 0f),
                    end = center + Offset(-4f, 4f),
                    strokeWidth = 1.6f,
                    cap = StrokeCap.Round,
                )
            }
            distance += markerSpacing
        }

        if (rangeOverlay != null) {
            val center = cellOffset(rangeOverlay.cell)
            val radius = (rangeOverlay.radius * cellWidth).toFloat()
            drawCircle(
                brush = Brush.radialGradient(
                    listOf(
                        rangeOverlay.color.copy(alpha = 0.20f),
                        rangeOverlay.color.copy(alpha = 0.07f),
                        Color.Transparent,
                    ),
                    center = center,
                    radius = radius,
                ),
                radius = radius,
                center = center,
            )
            drawCircle(
                color = rangeOverlay.color.copy(alpha = 0.78f),
                radius = radius,
                center = center,
                style = Stroke(
                    width = 2.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(9f, 6f)),
                    cap = StrokeCap.Round,
                ),
            )
            drawCircle(rangeOverlay.color.copy(alpha = 0.35f), 5.dp.toPx(), center, style = Stroke(1.5f))
        }

        val plotSize = unit * 0.72f
        map.plots.forEach { cell ->
            val center = cellOffset(cell)
            val occupied = cell in occupiedCells
            val topLeft = Offset(center.x - plotSize / 2f, center.y - plotSize / 2f)
            val plotSize2d = Size(plotSize, plotSize)
            val corner = CornerRadius(7.dp.toPx())
            drawRoundRect(
                color = colors.accent.copy(alpha = if (occupied) 0.025f else 0.07f),
                topLeft = topLeft - Offset(2f, 2f),
                size = Size(plotSize + 4f, plotSize + 4f),
                cornerRadius = corner,
            )
            drawRoundRect(
                color = Color.Black.copy(alpha = 0.34f),
                topLeft = topLeft + Offset(0f, 2f),
                size = plotSize2d,
                cornerRadius = corner,
            )
            drawRoundRect(
                color = colors.fieldDark.copy(alpha = 0.88f),
                topLeft = topLeft,
                size = plotSize2d,
                cornerRadius = corner,
            )
            drawRoundRect(
                color = colors.accent.copy(alpha = 0.16f),
                topLeft = topLeft,
                size = plotSize2d,
                cornerRadius = corner,
                style = Stroke(1f),
            )
            if (!occupied) {
                val length = plotSize * 0.22f
                val inset = 3.dp.toPx()
                val left = topLeft.x + inset
                val right = topLeft.x + plotSize - inset
                val top = topLeft.y + inset
                val bottom = topLeft.y + plotSize - inset
                val bracketColor = colors.accent.copy(alpha = 0.68f)
                drawLine(bracketColor, Offset(left, top + length), Offset(left, top), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(left, top), Offset(left + length, top), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(right - length, top), Offset(right, top), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(right, top), Offset(right, top + length), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(left, bottom - length), Offset(left, bottom), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(left, bottom), Offset(left + length, bottom), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(right - length, bottom), Offset(right, bottom), 1.5f, StrokeCap.Round)
                drawLine(bracketColor, Offset(right, bottom), Offset(right, bottom - length), 1.5f, StrokeCap.Round)
                drawLine(colors.accent.copy(alpha = 0.32f), center + Offset(-4f, 0f), center + Offset(4f, 0f), 1.2f, StrokeCap.Round)
                drawLine(colors.accent.copy(alpha = 0.32f), center + Offset(0f, -4f), center + Offset(0f, 4f), 1.2f, StrokeCap.Round)
            }
        }

        val spawn = gridOffset(pathGeometry.positionAt(0.0))
        val base = gridOffset(pathGeometry.positionAt(pathGeometry.totalLength))
        drawPortal(
            center = Offset(0f, spawn.y),
            color = Color(0xFFFB7185),
            elapsedSeconds = elapsedSeconds,
        )
        drawPortal(
            center = Offset(size.width, base.y),
            color = Color(0xFF4ADE80),
            elapsedSeconds = -elapsedSeconds,
        )
        drawMapLabel("SPAWN", Offset(8.dp.toPx(), (spawn.y - 30.dp.toPx()).coerceAtLeast(4.dp.toPx())), Color(0xFFFDA4AF), textMeasurer)
        drawMapLabel(
            "BASE",
            Offset(size.width - 50.dp.toPx(), (base.y - 30.dp.toPx()).coerceAtLeast(4.dp.toPx())),
            Color(0xFF86EFAC),
            textMeasurer,
        )

        drawRect(
            brush = Brush.radialGradient(
                listOf(Color.Transparent, Color.Black.copy(alpha = 0.28f)),
                center = Offset(size.width / 2f, size.height / 2f),
                radius = size.width * 0.72f,
            ),
        )
    }
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawPortal(
    center: Offset,
    color: Color,
    elapsedSeconds: Double,
) {
    val pulse = 1f + kotlin.math.sin(elapsedSeconds * 3.0).toFloat() * 0.08f
    drawCircle(color.copy(alpha = 0.10f), 20.dp.toPx() * pulse, center)
    drawCircle(color.copy(alpha = 0.55f), 13.dp.toPx(), center, style = Stroke(2.dp.toPx()))
    drawCircle(
        color = color.copy(alpha = 0.85f),
        radius = 8.dp.toPx(),
        center = center,
        style = Stroke(
            width = 2.dp.toPx(),
            pathEffect = PathEffect.dashPathEffect(floatArrayOf(4f, 3f)),
            cap = StrokeCap.Round,
        ),
    )
    drawCircle(color, 3.dp.toPx(), center)
}

private fun androidx.compose.ui.graphics.drawscope.DrawScope.drawMapLabel(
    label: String,
    topLeft: Offset,
    color: Color,
    textMeasurer: androidx.compose.ui.text.TextMeasurer,
) {
    drawRoundRect(
        color = Color(0xFF02040A).copy(alpha = 0.72f),
        topLeft = topLeft - Offset(3f, 2f),
        size = Size(48.dp.toPx(), 17.dp.toPx()),
        cornerRadius = CornerRadius(4.dp.toPx()),
    )
    drawText(
        textMeasurer = textMeasurer,
        text = label,
        topLeft = topLeft,
        style = TextStyle(
            color = color,
            fontSize = 9.sp,
            fontWeight = FontWeight.Bold,
            letterSpacing = 1.sp,
        ),
    )
}

private data class MapColors(
    val field: Color,
    val fieldLight: Color,
    val fieldDark: Color,
    val path: Color,
    val pathEdge: Color,
    val pathInner: Color,
    val accent: Color,
    val grid: Color,
) {
    companion object {
        fun from(map: GameMap): MapColors {
            val field = parseColor(map.theme.field)
            val path = parseColor(map.theme.path)
            val accent = parseColor(map.theme.accent)
            return MapColors(
                field = field,
                fieldLight = lerp(field, accent, 0.08f),
                fieldDark = lerp(field, Color.Black, 0.38f),
                path = path,
                pathEdge = lerp(path, Color.Black, 0.55f),
                pathInner = lerp(path, accent, 0.13f),
                accent = accent,
                grid = accent.copy(alpha = 0.045f),
            )
        }
    }
}

private const val GRID_COLUMNS = 16
private const val GRID_ROWS = 10
