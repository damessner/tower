package com.damessner.tower.core.engine

import org.junit.Assert.assertEquals
import org.junit.Assert.assertThrows
import org.junit.Test

class SimulationClockTest {
    @Test
    fun accumulatesFixedStepsAcrossFrames() {
        val clock = SimulationClock(fixedStepSeconds = 0.01, maxFrameSeconds = 0.1)

        assertEquals(3, clock.advance(0.035))
        assertEquals(0.005, clock.remainderSeconds, 0.000001)
        assertEquals(1, clock.advance(0.006))
        assertEquals(0.001, clock.remainderSeconds, 0.000001)
    }

    @Test
    fun clampsLongFramesAndResets() {
        val clock = SimulationClock(fixedStepSeconds = 0.01, maxFrameSeconds = 0.1)

        assertEquals(10, clock.advance(0.5))
        clock.reset()
        assertEquals(0.0, clock.remainderSeconds, 0.0)
    }

    @Test
    fun rejectsInvalidFrames() {
        val clock = SimulationClock()

        assertThrows(IllegalArgumentException::class.java) { clock.advance(-0.1) }
        assertThrows(IllegalArgumentException::class.java) { clock.advance(Double.NaN) }
    }
}
