package com.damessner.tower.core.engine

import kotlin.math.min

class SimulationClock(
    private val fixedStepSeconds: Double = 1.0 / 60.0,
    private val maxFrameSeconds: Double = 0.25,
) {
    init {
        require(fixedStepSeconds > 0.0) { "Fixed step must be positive" }
        require(maxFrameSeconds >= fixedStepSeconds) { "Maximum frame must fit at least one step" }
    }

    private var accumulator = 0.0

    val remainderSeconds: Double
        get() = accumulator

    fun advance(frameSeconds: Double): Int {
        require(frameSeconds >= 0.0 && frameSeconds.isFinite()) { "Invalid frame duration" }
        accumulator += min(frameSeconds, maxFrameSeconds)
        val steps = (accumulator / fixedStepSeconds).toInt()
        accumulator = (accumulator - steps * fixedStepSeconds).coerceAtLeast(0.0)
        return steps
    }

    fun reset() {
        accumulator = 0.0
    }
}
