// 內容腳本 - 監聽文字選取和鍵盤事件

let isExtensionActive = false;
let selectedText = '';

// 初始化
document.addEventListener('DOMContentLoaded', () => {
  console.log('Speak Selected Text content script loaded');
});

// 監聽來自background script的訊息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'getSelectedText') {
    const text = getSelectedText();
    if (text) {
      console.log('快捷鍵觸發，選取的文字:', text);
      // 發送文字到background script進行語音合成
      chrome.runtime.sendMessage({
        action: 'speakText',
        text: text
      });
    } else {
      console.log('快捷鍵觸發，但沒有選取任何文字');
    }
    sendResponse({ success: true });
  } else if (request.action === 'performSpeech') {
    // 在content script中執行語音合成
    console.log('收到performSpeech請求:', request.text, request.settings);
    speakText(request.text, request.settings);
    sendResponse({ success: true });
  } else if (request.action === 'getVoices') {
    // 獲取可用的語音引擎
    getAvailableVoices().then(voices => {
      sendResponse({ voices: voices });
    });
    return true; // 保持訊息通道開啟以等待異步回應
  }
  
  return true;
});

// 獲取當前選取的文字
function getSelectedText() {
  const selection = window.getSelection();
  const text = selection.toString().trim();
  
  if (text) {
    console.log('選取的文字:', text);
    return text;
  }
  
  return null;
}

// 監聽文字選取事件（可選功能）
document.addEventListener('mouseup', async () => {
  const text = getSelectedText();
  if (text) {
    selectedText = text;
    // 檢查是否要顯示提示視窗
    try {
      const response = await chrome.runtime.sendMessage({ action: 'getSettings' });
      const settings = response.settings || {};
      console.log('文字選取 - 取得設定:', settings);
      if (settings.showNotification === true || settings.showNotification === undefined) {
        console.log('顯示選取指示器');
        showSelectionIndicator();
      } else {
        console.log('不顯示選取指示器（設定已關閉）');
      }
    } catch (error) {
      console.log('無法獲取設定，預設顯示提示');
      // 如果無法獲取設定，預設顯示提示
      showSelectionIndicator();
    }
  }
});

// 監聽鍵盤事件（備用方案）
document.addEventListener('keydown', (event) => {
  // 檢查是否按下了Alt+S（備用觸發方式）
  if (event.altKey && event.key === 's') {
    event.preventDefault();
    const text = getSelectedText();
    if (text) {
      console.log('Alt+S 快捷鍵觸發，選取的文字:', text);
      chrome.runtime.sendMessage({
        action: 'speakText',
        text: text
      });
      // 根據設定決定是否顯示視覺回饋
      chrome.runtime.sendMessage({ action: 'getSettings' }).then(response => {
        const settings = response.settings || {};
        console.log('Alt+S快捷鍵 - 取得設定:', settings);
        if (settings.showNotification === true || settings.showNotification === undefined) {
          console.log('顯示快捷鍵指示器');
          showSelectionIndicator();
        } else {
          console.log('不顯示快捷鍵指示器（設定已關閉）');
        }
      }).catch(() => {
        console.log('無法獲取設定，預設顯示提示');
        // 如果無法獲取設定，預設顯示提示
        showSelectionIndicator();
      });
    } else {
      console.log('Alt+S 快捷鍵觸發，但沒有選取文字');
    }
  }
});

// 顯示選取指示器（視覺回饋）
function showSelectionIndicator() {
  // 移除之前的指示器
  const existingIndicator = document.getElementById('speak-selection-indicator');
  if (existingIndicator) {
    existingIndicator.remove();
  }
  
  // 創建新的指示器
  const indicator = document.createElement('div');
  indicator.id = 'speak-selection-indicator';
  indicator.innerHTML = '🔊 按 Alt+S 朗讀';
  indicator.style.cssText = `
    position: fixed;
    top: 10px;
    right: 10px;
    background: #4CAF50;
    color: white;
    padding: 8px 12px;
    border-radius: 4px;
    font-size: 12px;
    font-family: Arial, sans-serif;
    z-index: 10000;
    box-shadow: 0 2px 8px rgba(0,0,0,0.2);
    animation: fadeInOut 3s ease-in-out;
  `;
  
  // 添加CSS動畫
  if (!document.getElementById('speak-selection-styles')) {
    const style = document.createElement('style');
    style.id = 'speak-selection-styles';
    style.textContent = `
      @keyframes fadeInOut {
        0% { opacity: 0; transform: translateY(-10px); }
        20% { opacity: 1; transform: translateY(0); }
        80% { opacity: 1; transform: translateY(0); }
        100% { opacity: 0; transform: translateY(-10px); }
      }
    `;
    document.head.appendChild(style);
  }
  
  document.body.appendChild(indicator);
  
  // 3秒後自動移除
  setTimeout(() => {
    if (indicator.parentNode) {
      indicator.remove();
    }
  }, 3000);
}

// 清理函數
function cleanup() {
  const indicator = document.getElementById('speak-selection-indicator');
  if (indicator) {
    indicator.remove();
  }
}

// 頁面卸載時清理
window.addEventListener('beforeunload', cleanup);

// 語音合成函數
function speakText(text, settings) {
  console.log('speakText函數被調用:', text, settings);
  if (!text || text.trim() === '') {
    console.log('沒有文字需要朗讀');
    return;
  }

  // 停止當前播放
  if (speechSynthesis.speaking) {
    speechSynthesis.cancel();
  }

  // 建立語音合成物件
  const utterance = new SpeechSynthesisUtterance(text);
  
  // 設定語音參數
  if (settings) {
    utterance.rate = settings.rate || 1.0;
    utterance.pitch = settings.pitch || 1.0;
    utterance.volume = settings.volume || 1.0;
    utterance.lang = settings.lang || 'en-US';
    
    // 如果有指定語音引擎，使用它
    if (settings.voice) {
      const voices = speechSynthesis.getVoices();
      const selectedVoice = voices.find(voice => voice.name === settings.voice);
      if (selectedVoice) {
        utterance.voice = selectedVoice;
      }
    }
  }

  // 事件監聽
  utterance.onstart = () => {
    console.log('開始朗讀:', text);
  };
  
  utterance.onend = () => {
    console.log('朗讀完成');
  };
  
  utterance.onerror = (event) => {
    console.error('語音合成錯誤:', event.error);
  };

  // 開始朗讀
  speechSynthesis.speak(utterance);
}

// 獲取可用的語音引擎
function getAvailableVoices() {
  return new Promise((resolve) => {
    let voices = speechSynthesis.getVoices();
    
    if (voices.length > 0) {
      resolve(voices);
    } else {
      // 如果語音引擎還沒載入，等待載入完成
      speechSynthesis.onvoiceschanged = () => {
        voices = speechSynthesis.getVoices();
        resolve(voices);
      };
    }
  });
}
