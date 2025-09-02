// 背景腳本 - 處理語音合成和鍵盤快捷鍵

// 語音合成設定
let speechSettings = {
  rate: 1.0,        // 語速
  pitch: 1.0,       // 音調
  volume: 1.0,      // 音量
  voice: null,      // 語音引擎
  lang: 'en-US',    // 語言
  showNotification: true  // 顯示提示視窗
};

// 初始化設定
chrome.runtime.onInstalled.addListener(async () => {
  // 載入儲存的設定
  const result = await chrome.storage.sync.get(['speechSettings']);
  if (result.speechSettings) {
    speechSettings = { ...speechSettings, ...result.speechSettings };
  }
  
  console.log('Speak Selected Text 擴充功能已安裝');
});

// 監聽鍵盤快捷鍵
chrome.commands.onCommand.addListener((command) => {
  console.log('快捷鍵觸發:', command);
  if (command === 'speak-selected-text') {
    console.log('正在執行speak-selected-text命令');
    // 向當前分頁的content script發送訊息
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        console.log('向分頁發送getSelectedText訊息:', tabs[0].id);
        chrome.tabs.sendMessage(tabs[0].id, { action: 'getSelectedText' });
      } else {
        console.log('沒有找到活躍的分頁');
      }
    });
  }
});

// 監聽來自popup和content script的訊息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'speakText') {
    console.log('收到speakText請求:', request.text);
    // 將語音合成請求轉發到當前活躍的分頁
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, {
          action: 'performSpeech',
          text: request.text,
          settings: speechSettings
        });
      }
    });
    sendResponse({ success: true });
  } else if (request.action === 'getSettings') {
    sendResponse({ settings: speechSettings });
  } else if (request.action === 'updateSettings') {
    speechSettings = { ...speechSettings, ...request.settings };
    chrome.storage.sync.set({ speechSettings });
    console.log('設定已更新:', speechSettings);
    sendResponse({ success: true });
  } else if (request.action === 'getVoices') {
    // 將獲取語音引擎的請求轉發到當前活躍的分頁
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs[0]) {
        chrome.tabs.sendMessage(tabs[0].id, { action: 'getVoices' }, (response) => {
          sendResponse(response);
        });
      } else {
        sendResponse({ voices: [] });
      }
    });
    return true; // 保持訊息通道開啟以等待異步回應
  }
  
  return true; // 保持訊息通道開啟
});
