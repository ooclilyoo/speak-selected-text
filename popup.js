// 彈出視窗腳本 - 處理設定介面

document.addEventListener('DOMContentLoaded', async () => {
  await initializePopup();
  setupEventListeners();
});

// 初始化彈出視窗
async function initializePopup() {
  try {
    // 載入語音引擎列表
    await loadVoices();
    
    // 載入儲存的設定
    await loadSettings();
    
    console.log('彈出視窗初始化完成');
  } catch (error) {
    console.error('初始化錯誤:', error);
  }
}

// 載入可用的語音引擎
async function loadVoices() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getVoices' });
    const voices = response.voices || [];
    
    const voiceSelect = document.getElementById('voice-select');
    voiceSelect.innerHTML = '<option value="">使用預設語音</option>';
    
    // 過濾支援的語音引擎
    const supportedVoices = voices.filter(voice => 
      voice.lang.startsWith('en') || voice.lang.startsWith('zh') || voice.lang.startsWith('ja')
    );
    
    supportedVoices.forEach(voice => {
      const option = document.createElement('option');
      option.value = voice.name;
      option.textContent = `${voice.name} (${voice.lang})`;
      voiceSelect.appendChild(option);
    });
    
    console.log(`載入了 ${supportedVoices.length} 個語音引擎`);
  } catch (error) {
    console.error('載入語音引擎失敗:', error);
  }
}

// 載入儲存的設定
async function loadSettings() {
  try {
    const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
    const settings = response.settings || {};
    
    // 設定滑桿值
    document.getElementById('rate-slider').value = settings.rate || 1.0;
    document.getElementById('pitch-slider').value = settings.pitch || 1.0;
    document.getElementById('volume-slider').value = settings.volume || 1.0;
    document.getElementById('language-select').value = settings.lang || 'en-US';
    
    // 設定語音引擎
    if (settings.voice) {
      document.getElementById('voice-select').value = settings.voice;
    }
    
    // 設定提示視窗開關（預設為true）
    document.getElementById('show-notification-toggle').checked = settings.showNotification === undefined ? true : settings.showNotification;
    
    // 更新顯示值
    updateSliderValues();
    
    console.log('設定載入完成');
  } catch (error) {
    console.error('載入設定失敗:', error);
  }
}

// 設定事件監聽器
function setupEventListeners() {
  // 滑桿事件
  const sliders = ['rate-slider', 'pitch-slider', 'volume-slider'];
  sliders.forEach(sliderId => {
    const slider = document.getElementById(sliderId);
    slider.addEventListener('input', updateSliderValues);
  });
  
  // 測試按鈕
  document.getElementById('test-speak-btn').addEventListener('click', testSpeak);
  
  // 儲存設定按鈕
  document.getElementById('save-settings-btn').addEventListener('click', saveSettings);
  
  // 重設設定按鈕
  document.getElementById('reset-settings-btn').addEventListener('click', resetSettings);
  
  // 設定變更時自動儲存
  const settingElements = [
    'voice-select', 'language-select', 'rate-slider', 
    'pitch-slider', 'volume-slider', 'show-notification-toggle'
  ];
  
  settingElements.forEach(elementId => {
    document.getElementById(elementId).addEventListener('change', saveSettings);
  });
}

// 更新滑桿顯示值
function updateSliderValues() {
  const rateValue = document.getElementById('rate-slider').value;
  const pitchValue = document.getElementById('pitch-slider').value;
  const volumeValue = document.getElementById('volume-slider').value;
  
  document.getElementById('rate-value').textContent = rateValue;
  document.getElementById('pitch-value').textContent = pitchValue;
  document.getElementById('volume-value').textContent = volumeValue;
}

// 測試語音功能
async function testSpeak() {
  const testText = document.getElementById('test-text').value.trim();
  
  if (!testText) {
    alert('請輸入測試文字');
    return;
  }
  
  try {
    // 先靜默儲存當前設定（不顯示通知）
    await saveSettingsQuietly();
    
    // 直接在popup中執行語音合成測試
    await performSpeechInPopup(testText);
    
    console.log('測試朗讀:', testText);
    showNotification('正在測試朗讀...', 'info');
  } catch (error) {
    console.error('測試朗讀失敗:', error);
    showNotification('測試朗讀失敗，請檢查設定', 'error');
  }
}

// 在popup中執行語音合成
async function performSpeechInPopup(text) {
  return new Promise((resolve, reject) => {
    if (!text || text.trim() === '') {
      reject(new Error('沒有文字需要朗讀'));
      return;
    }

    // 停止當前播放
    if (speechSynthesis.speaking) {
      speechSynthesis.cancel();
    }

    // 建立語音合成物件
    const utterance = new SpeechSynthesisUtterance(text);
    
    // 設定語音參數
    utterance.rate = parseFloat(document.getElementById('rate-slider').value);
    utterance.pitch = parseFloat(document.getElementById('pitch-slider').value);
    utterance.volume = parseFloat(document.getElementById('volume-slider').value);
    utterance.lang = document.getElementById('language-select').value;
    
    // 設定語音引擎
    const selectedVoiceName = document.getElementById('voice-select').value;
    if (selectedVoiceName) {
      const voices = speechSynthesis.getVoices();
      const selectedVoice = voices.find(voice => voice.name === selectedVoiceName);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    }

    // 事件監聽
    utterance.onstart = () => {
      console.log('開始測試朗讀:', text);
    };
    
    utterance.onend = () => {
      console.log('測試朗讀完成');
      resolve();
    };
    
    utterance.onerror = (event) => {
      console.error('語音合成錯誤:', event.error);
      reject(new Error('語音合成錯誤: ' + event.error));
    };

    // 開始朗讀
    speechSynthesis.speak(utterance);
  });
}

// 儲存設定
async function saveSettings() {
  try {
    const settings = {
      rate: parseFloat(document.getElementById('rate-slider').value),
      pitch: parseFloat(document.getElementById('pitch-slider').value),
      volume: parseFloat(document.getElementById('volume-slider').value),
      lang: document.getElementById('language-select').value,
      voice: document.getElementById('voice-select').value || null,
      showNotification: document.getElementById('show-notification-toggle').checked
    };
    
    await chrome.runtime.sendMessage({
      action: 'updateSettings',
      settings: settings
    });
    
    // 顯示儲存成功提示
    showNotification('設定已儲存', 'success');
    
    console.log('設定已儲存:', settings);
  } catch (error) {
    console.error('儲存設定失敗:', error);
    showNotification('儲存設定失敗', 'error');
  }
}

// 靜默儲存設定（不顯示通知）
async function saveSettingsQuietly() {
  try {
    const settings = {
      rate: parseFloat(document.getElementById('rate-slider').value),
      pitch: parseFloat(document.getElementById('pitch-slider').value),
      volume: parseFloat(document.getElementById('volume-slider').value),
      lang: document.getElementById('language-select').value,
      voice: document.getElementById('voice-select').value || null,
      showNotification: document.getElementById('show-notification-toggle').checked
    };
    
    await chrome.runtime.sendMessage({
      action: 'updateSettings',
      settings: settings
    });
    
    console.log('設定已靜默儲存:', settings);
  } catch (error) {
    console.error('儲存設定失敗:', error);
    throw error;
  }
}

// 重設設定
async function resetSettings() {
  if (confirm('確定要重設所有設定嗎？')) {
    try {
      // 重設為預設值
      document.getElementById('rate-slider').value = 1.0;
      document.getElementById('pitch-slider').value = 1.0;
      document.getElementById('volume-slider').value = 1.0;
      document.getElementById('language-select').value = 'en-US';
      document.getElementById('voice-select').value = '';
      document.getElementById('show-notification-toggle').checked = true;
      
      updateSliderValues();
      
      // 儲存重設後的設定
      await saveSettings();
      
      showNotification('設定已重設', 'success');
    } catch (error) {
      console.error('重設設定失敗:', error);
      showNotification('重設設定失敗', 'error');
    }
  }
}

// 顯示通知
function showNotification(message, type = 'info') {
  // 移除現有通知
  const existingNotification = document.querySelector('.notification');
  if (existingNotification) {
    existingNotification.remove();
  }
  
  // 創建新通知
  const notification = document.createElement('div');
  notification.className = `notification notification-${type}`;
  notification.textContent = message;
  
  // 添加樣式
  notification.style.cssText = `
    position: fixed;
    top: 10px;
    left: 50%;
    transform: translateX(-50%);
    padding: 8px 16px;
    border-radius: 4px;
    font-size: 12px;
    font-weight: bold;
    z-index: 1000;
    animation: slideDown 0.3s ease-out;
  `;
  
  // 設定顏色
  if (type === 'success') {
    notification.style.backgroundColor = '#4CAF50';
    notification.style.color = 'white';
  } else if (type === 'error') {
    notification.style.backgroundColor = '#f44336';
    notification.style.color = 'white';
  } else {
    notification.style.backgroundColor = '#2196F3';
    notification.style.color = 'white';
  }
  
  document.body.appendChild(notification);
  
  // 3秒後自動移除
  setTimeout(() => {
    if (notification.parentNode) {
      notification.remove();
    }
  }, 3000);
}
