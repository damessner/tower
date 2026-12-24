package com.damessner.tower

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import com.damessner.tower.data.AssetContentRepository
import com.damessner.tower.data.DataStoreSaveStore
import com.damessner.tower.ui.FoundationScreen
import com.damessner.tower.ui.FoundationViewModel
import com.damessner.tower.ui.FoundationViewModelFactory
import com.damessner.tower.ui.TowerTheme

class MainActivity : ComponentActivity() {
    private val viewModel: FoundationViewModel by viewModels {
        FoundationViewModelFactory(
            contentRepository = AssetContentRepository(assets),
            saveStore = DataStoreSaveStore(applicationContext),
        )
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
            navigationBarStyle = SystemBarStyle.dark(android.graphics.Color.TRANSPARENT),
        )
        setContent {
            TowerTheme {
                FoundationScreen(viewModel)
            }
        }
    }
}
