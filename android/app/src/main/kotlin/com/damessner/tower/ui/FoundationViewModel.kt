package com.damessner.tower.ui

import androidx.lifecycle.ViewModel
import androidx.lifecycle.ViewModelProvider
import androidx.lifecycle.viewModelScope
import com.damessner.tower.core.model.GameContent
import com.damessner.tower.core.progress.Progression
import com.damessner.tower.core.progress.SaveData
import com.damessner.tower.data.ContentRepository
import com.damessner.tower.data.SaveStore
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext

sealed interface FoundationUiState {
    data object Loading : FoundationUiState
    data class Ready(val content: GameContent, val save: SaveData) : FoundationUiState
    data class Error(val message: String) : FoundationUiState
}

class FoundationViewModel(
    private val contentRepository: ContentRepository,
    private val saveStore: SaveStore,
) : ViewModel() {
    private val mutableState = MutableStateFlow<FoundationUiState>(FoundationUiState.Loading)
    val state: StateFlow<FoundationUiState> = mutableState.asStateFlow()

    init {
        viewModelScope.launch {
            try {
                val content = withContext(Dispatchers.IO) { contentRepository.load() }
                saveStore.save.collect { save ->
                    mutableState.value = FoundationUiState.Ready(
                        content = content,
                        save = Progression.reconcile(content, save),
                    )
                }
            } catch (error: Exception) {
                mutableState.value = FoundationUiState.Error(error.message ?: "Unable to load game content")
            }
        }
    }

    fun selectMap(mapId: String) {
        val ready = mutableState.value as? FoundationUiState.Ready ?: return
        viewModelScope.launch {
            try {
                saveStore.write(Progression.selectMap(ready.content, ready.save, mapId))
            } catch (error: Exception) {
                mutableState.value = FoundationUiState.Error(error.message ?: "Unable to save map selection")
            }
        }
    }

    fun completeMap(mapId: String) {
        val ready = mutableState.value as? FoundationUiState.Ready ?: return
        if (mapId in ready.save.completedMapIds) return
        viewModelScope.launch {
            try {
                saveStore.write(Progression.completeMap(ready.content, ready.save, mapId))
            } catch (error: Exception) {
                mutableState.value = FoundationUiState.Error(error.message ?: "Unable to save map completion")
            }
        }
    }

    fun updateGameSpeed(speed: Int) {
        val ready = mutableState.value as? FoundationUiState.Ready ?: return
        viewModelScope.launch {
            try {
                saveStore.write(
                    ready.save.copy(settings = ready.save.settings.copy(gameSpeed = speed)),
                )
            } catch (error: Exception) {
                mutableState.value = FoundationUiState.Error(error.message ?: "Unable to save game speed")
            }
        }
    }
}

class FoundationViewModelFactory(
    private val contentRepository: ContentRepository,
    private val saveStore: SaveStore,
) : ViewModelProvider.Factory {
    @Suppress("UNCHECKED_CAST")
    override fun <T : ViewModel> create(modelClass: Class<T>): T {
        require(modelClass.isAssignableFrom(FoundationViewModel::class.java)) {
            "Unknown ViewModel ${modelClass.name}"
        }
        return FoundationViewModel(contentRepository, saveStore) as T
    }
}
