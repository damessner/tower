package com.damessner.tower.core.engine

import com.damessner.tower.core.model.Cell
import kotlin.math.sqrt

class PathGeometry(path: List<Cell>) {
    private data class Segment(
        val start: GamePosition,
        val end: GamePosition,
        val startDistance: Double,
        val length: Double,
    )

    private val segments: List<Segment>
    val totalLength: Double

    init {
        require(path.size >= 2) { "A path needs at least two waypoints" }
        var distance = 0.0
        segments = path.zipWithNext().mapNotNull { (startCell, endCell) ->
            val start = GamePosition(startCell.x.toDouble(), startCell.y.toDouble())
            val end = GamePosition(endCell.x.toDouble(), endCell.y.toDouble())
            val length = start.distanceTo(end)
            if (length == 0.0) {
                null
            } else {
                Segment(start, end, distance, length).also { distance += length }
            }
        }
        require(segments.isNotEmpty()) { "A path needs a non-zero segment" }
        totalLength = distance
    }

    fun positionAt(distance: Double): GamePosition {
        val clamped = distance.coerceIn(0.0, totalLength)
        val segment = segments.firstOrNull { clamped <= it.startDistance + it.length } ?: segments.last()
        val ratio = ((clamped - segment.startDistance) / segment.length).coerceIn(0.0, 1.0)
        return GamePosition(
            x = segment.start.x + (segment.end.x - segment.start.x) * ratio,
            y = segment.start.y + (segment.end.y - segment.start.y) * ratio,
        )
    }

    private fun GamePosition.distanceTo(other: GamePosition): Double {
        val dx = x - other.x
        val dy = y - other.y
        return sqrt(dx * dx + dy * dy)
    }
}
