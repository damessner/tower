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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.drawText
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import com.damessner.tower.core.model.Cell
import com.damessner.tower.core.model.GameMap

data class RangeOverlay(val cell: Cell, val radius: Double, val color: Color)

@Composable
fun MapCanvas(
    map: GameMap,
    modifier: Modifier = Modifier,
    rangeOverlay: RangeOverlay? = null,
    onCellTap: ((Cell) -> Unit)? = null,
) {
    val textMeasurer = rememberTextMeasurer()
    val colors = remember(map) {
        MapColors(
            field = parseColor(map.theme.field),
            path = parseColor(map.theme.path),
            accent = parseColor(map.theme.accent),
        )
    }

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
        drawRect(colors.field)
        val cellWidth = size.width / GRID_COLUMNS
        val cellHeight = size.height / GRID_ROWS

        fun cellOffset(cell: Cell): Offset = Offset(
            (cell.x + 0.5f) * cellWidth,
            (cell.y + 0.5f) * cellHeight,
        )

        for (column in 1 until GRID_COLUMNS) {
            val x = column * cellWidth
            drawLine(Color.White.copy(alpha = 0.05f), Offset(x, 0f), Offset(x, size.height))
        }
        for (row in 1 until GRID_ROWS) {
            val y = row * cellHeight
            drawLine(Color.White.copy(alpha = 0.05f), Offset(0f, y), Offset(size.width, y))
        }

        val path = Path()
        map.path.forEachIndexed { index, cell ->
            val offset = cellOffset(cell)
            if (index == 0) path.moveTo(offset.x, offset.y) else path.lineTo(offset.x, offset.y)
        }
        val pathWidth = minOf(cellWidth, cellHeight) * 0.62f
        drawPath(
            path = path,
            color = Color.Black.copy(alpha = 0.45f),
            style = Stroke(
                width = pathWidth + 8.dp.toPx(),
                cap = StrokeCap.Round,
                join = StrokeJoin.Round,
            ),
        )
        drawPath(
            path = path,
            color = colors.path,
            style = Stroke(
                width = pathWidth,
                cap = StrokeCap.Round,
                join = StrokeJoin.Round,
            ),
        )
        drawPath(
            path = path,
            color = colors.accent.copy(alpha = 0.55f),
            style = Stroke(
                width = 2.dp.toPx(),
                pathEffect = PathEffect.dashPathEffect(floatArrayOf(12f, 12f)),
                cap = StrokeCap.Round,
            ),
        )

        if (rangeOverlay != null) {
            val center = cellOffset(rangeOverlay.cell)
            val radius = (rangeOverlay.radius * cellWidth).toFloat()
            drawCircle(rangeOverlay.color.copy(alpha = 0.08f), radius, center)
            drawCircle(
                color = rangeOverlay.color.copy(alpha = 0.65f),
                radius = radius,
                center = center,
                style = Stroke(
                    width = 2.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(8f, 6f)),
                ),
            )
        }

        val plotSize = minOf(cellWidth, cellHeight) * 0.70f
        map.plots.forEach { cell ->
            val center = cellOffset(cell)
            val topLeft = Offset(center.x - plotSize / 2f, center.y - plotSize / 2f)
            val plotSize2d = Size(plotSize, plotSize)
            val corner = CornerRadius(8.dp.toPx())
            drawRoundRect(
                color = Color.Black.copy(alpha = 0.25f),
                topLeft = topLeft,
                size = plotSize2d,
                cornerRadius = corner,
            )
            drawRoundRect(
                color = colors.accent.copy(alpha = 0.55f),
                topLeft = topLeft,
                size = plotSize2d,
                cornerRadius = corner,
                style = Stroke(
                    width = 1.5.dp.toPx(),
                    pathEffect = PathEffect.dashPathEffect(floatArrayOf(6f, 4f)),
                ),
            )
        }

        val spawnY = cellOffset(Cell(0, map.path.first().y)).y
        val baseY = cellOffset(Cell(0, map.path.last().y)).y
        val markerSize = 12.dp.toPx()
        val spawnMarker = Path().apply {
            moveTo(4.dp.toPx(), spawnY - markerSize)
            lineTo(4.dp.toPx() + markerSize * 1.8f, spawnY)
            lineTo(4.dp.toPx(), spawnY + markerSize)
            close()
        }
        val baseMarker = Path().apply {
            moveTo(size.width - 4.dp.toPx(), baseY - markerSize)
            lineTo(size.width - 4.dp.toPx() - markerSize * 1.8f, baseY)
            lineTo(size.width - 4.dp.toPx(), baseY + markerSize)
            close()
        }
        drawPath(spawnMarker, Color(0xFFFCA5A5))
        drawPath(baseMarker, Color(0xFF86EFAC))
        drawText(
            textMeasurer = textMeasurer,
            text = "SPAWN",
            topLeft = Offset(8.dp.toPx(), (spawnY - 26.dp.toPx()).coerceAtLeast(4.dp.toPx())),
            style = TextStyle(
                color = Color(0xFFFCA5A5),
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
            ),
        )
        drawText(
            textMeasurer = textMeasurer,
            text = "BASE",
            topLeft = Offset(size.width - 52.dp.toPx(), (baseY - 26.dp.toPx()).coerceAtLeast(4.dp.toPx())),
            style = TextStyle(
                color = Color(0xFF86EFAC),
                fontSize = 10.sp,
                fontWeight = FontWeight.Bold,
            ),
        )
    }
}

private data class MapColors(val field: Color, val path: Color, val accent: Color)

private const val GRID_COLUMNS = 16
private const val GRID_ROWS = 10
