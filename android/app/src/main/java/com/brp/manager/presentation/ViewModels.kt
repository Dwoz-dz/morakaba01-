package com.brp.manager.presentation

import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.brp.manager.data.AuthRepository
import com.brp.manager.data.DataRepository
import com.brp.manager.domain.AppNotification
import com.brp.manager.domain.Task
import com.brp.manager.domain.UserProfile
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

class MainViewModel : ViewModel() {
    private val authRepo = AuthRepository()
    private val dataRepo = DataRepository()

    private val _user = MutableStateFlow<UserProfile?>(null)
    val user = _user.asStateFlow()

    private val _tasks = MutableStateFlow<List<Task>>(emptyList())
    val tasks = _tasks.asStateFlow()

    private val _notifications = MutableStateFlow<List<AppNotification>>(emptyList())
    val notifications = _notifications.asStateFlow()

    init {
        checkAuth()
    }

    fun checkAuth() {
        viewModelScope.launch {
            try {
                _user.value = authRepo.getCurrentUser()
                if (_user.value != null) {
                    loadData()
                }
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    private fun loadData() {
        viewModelScope.launch {
            try {
                val currentUser = _user.value ?: return@launch
                _tasks.value = dataRepo.getTasks(currentUser.id, currentUser.role)
                _notifications.value = dataRepo.getNotifications()
            } catch (e: Exception) {
                e.printStackTrace()
            }
        }
    }

    fun login(email: String, pass: String) {
        viewModelScope.launch {
            try {
                authRepo.login(email, pass)
                checkAuth()
            } catch (e: Exception) {
                e.printStackTrace()
                // Handle Error
            }
        }
    }

    fun logout() {
        viewModelScope.launch {
            authRepo.logout()
            _user.value = null
        }
    }
}
