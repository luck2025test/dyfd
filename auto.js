"auto*"; // 开启无障碍模式与自动点击权限

let storage = storages.create("douyin_live_cookie_store");

if (!requestScreenCapture()) {
    toast("请求截图权限失败！");
    exit();
}

let window = floaty.rawWindow(
    <vertical id="root_layout" bg="#cc1e1e24" padding="8">
        <horizontal id="drag_bar" gravity="center" bg="#444444" padding="4">
            <text text="🏷️ 抖音福袋优化版" textColor="#ffffff" textSize="11sp" layout_weight="1"/>
            <button id="btn_toggle" text="▶️ 运行" w="auto" textSize="10sp"/>
            <button id="btn_reset" text="🔄 重置" w="auto" margin="2 0 0 0" textSize="10sp"/>
            <button id="btn_clear" text="🗑️ 清" w="auto" margin="2 0 0 0" textSize="10sp"/>
        </horizontal>
        <horizontal bg="#333333" padding="4" margin="0 2 0 0" gravity="center_vertical">
            <text text="上限:" textColor="#ffffff" textSize="11sp"/>
            <button id="btn_minus" text="-" w="25dp" h="28dp" textSize="12sp" margin="2 0 0 0"/>
            <input id="et_limit" text="10" w="35dp" h="28dp" textSize="11sp" textColor="#ffffff" inputType="number" singleLine="true" gravity="center" bg="#444444" margin="2 0 2 0"/>
            <button id="btn_plus" text="+" w="25dp" h="28dp" textSize="12sp" margin="0 0 2 0"/>
            <button id="btn_set_limit" text="确定" w="auto" h="28dp" textSize="10sp"/>
        </horizontal>
        <horizontal bg="#222222" padding="4" margin="0 2 0 0" gravity="center_vertical">
            <text id="tv_stats" text="📊 参与:0/10 | 未开奖:0 | 钻石:0 | 🏆:0" textColor="#ffff00" textSize="10sp" layout_weight="1"/>
        </horizontal>
        <scroll id="scroll_log" h="150dp" bg="#aa121212" margin="0 2 0 0" padding="4">
            <vertical>
                <text id="tv_log" text="[系统] 引擎就绪...\n" textColor="#00ff00" textSize="11sp" />
            </vertical>
        </scroll>
    </vertical>
);

window.setTouchable(true);
window.setPosition(50, 100);

let x = 0, y = 0, windowX = 0, windowY = 0;
let isMoving = false;
window.drag_bar.setOnTouchListener(function(view, event) {
    switch (event.getAction()) {
        case android.view.MotionEvent.ACTION_DOWN:
            x = event.getRawX();
            y = event.getRawY();
            windowX = window.getX();
            windowY = window.getY();
            isMoving = false;
            return true;
        case android.view.MotionEvent.ACTION_MOVE:
            let dx = event.getRawX() - x;
            let dy = event.getRawY() - y;
            if (Math.abs(dx) > 5 || Math.abs(dy) > 5) isMoving = true;
            window.setPosition(windowX + dx, windowY + dy);
            return true;
        case android.view.MotionEvent.ACTION_UP:
            return isMoving;
    }
    return false;
});

function printLog(msg) {
    console.log(msg);
    ui.post(function() {
        let t = window.tv_log.getText();
        window.tv_log.setText(t + "\n" + msg);
        window.scroll_log.post(function() {
            window.scroll_log.fullScroll(android.view.View.FOCUS_DOWN);
        });
    });
}

function updateStatsUI() {
    ui.post(function() {
        window.tv_stats.setText("📊 参与:" + totalParticipatedCount + "/" + CONFIG.maxParticipateCount + " | 未开奖:" + activeLotteries.length + " | 钻石:" + totalDiamondsWon + " | 🏆:" + winningRecords.length);
    });
}

const CONFIG = {
    scanInterval: 3000,             
    roomCheckDelay: 3500,          
    cooldownTime: 30 * 60 * 1000,  
    httpTimeout: 6000,     
    maxParticipateCount: 10,       
    appPackage: "com.ss.android.ugc.aweme",
    headers: {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36",
        "Accept": "application/json, text/plain, */*",
        "Accept-Language": "zh-CN,zh;q=0.9",
        "Referer": "https://live.douyin.com/"
    }
};

let isRunning = false;
let isWaitingForLottery = false; 
let scannedRidMap = new Map();  
let activeLotteries = []; 
let winningRecords = [];  
let totalParticipatedCount = 0; 
let totalDiamondsWon = 0;       
let maxTimeCursor = 0;          

window.btn_plus.click(() => {
    let val = parseInt(window.et_limit.text(), 10) || 10;
    val++;
    window.et_limit.setText(val.toString());
    CONFIG.maxParticipateCount = val;
    updateStatsUI();
});

window.btn_minus.click(() => {
    let val = parseInt(window.et_limit.text(), 10) || 10;
    if (val > 1) val--;
    window.et_limit.setText(val.toString());
    CONFIG.maxParticipateCount = val;
    updateStatsUI();
});

window.btn_set_limit.click(() => {
    let limitVal = parseInt(window.et_limit.text(), 10);
    if (!isNaN(limitVal) && limitVal > 0) {
        CONFIG.maxParticipateCount = limitVal;
        printLog("⚙️ 上限已修改为: " + limitVal);
        updateStatsUI();
        toast("上限修改成功: " + limitVal);
    } else {
        toast("请输入有效数字！");
    }
});

window.et_limit.on("key", function(keyCode, event) {
    if (event.getAction() == android.view.KeyEvent.ACTION_DOWN && keyCode == android.view.KeyEvent.KEYCODE_ENTER) {
        let limitVal = parseInt(window.et_limit.text(), 10);
        if (!isNaN(limitVal) && limitVal > 0) {
            CONFIG.maxParticipateCount = limitVal;
            printLog("⚙️ 上限已修改为: " + limitVal);
            updateStatsUI();
            toast("上限修改成功: " + limitVal);
        }
        return true;
    }
});

window.btn_clear.click(() => { ui.post(() => { window.tv_log.setText(""); }); });

window.btn_toggle.click(() => {
    isRunning = !isRunning;
    window.btn_toggle.setText(isRunning ? "⏸️ 暂停" : "▶️ 运行");
    printLog(isRunning ? "▶️ 巡航已启动..." : "⏸️ 巡航已暂停");
});

window.btn_reset.click(() => {
    scannedRidMap.clear();
    activeLotteries = [];
    winningRecords = [];
    totalParticipatedCount = 0;
    totalDiamondsWon = 0;
    maxTimeCursor = 0;
    isWaitingForLottery = false;
    updateStatsUI();
    printLog("🔄 已重置所有状态与统计");
});

function buildFeedUrl() {
    let isFirst = (maxTimeCursor === 0);
    let action = isFirst ? "page_refresh" : "load_more";
    let actionType = isFirst ? "refresh" : "loadmore";

    let baseUrl = "https://live.douyin.com/webcast/feed/";
    let params = [
        "aid=6383", "app_name=douyin_web", "live_id=1", "device_platform=web", "language=zh-CN",
        "enter_from=" + action, "cookie_enabled=true", "screen_width=1440", "screen_height=900",
        "action=" + action, "action_type=" + actionType
    ];
    if (!isFirst) params.push("max_time=" + maxTimeCursor);
    return baseUrl + "?" + params.join("&");
}

function openRoomInApp(webRid, roomId) {
    try {
        let schemeData = roomId ? ("snssdk1128://live?room_id=" + roomId) : ("snssdk1128://live?web_rid=" + webRid);
        app.startActivity({
            action: "android.intent.action.VIEW",
            data: schemeData,
            packageName: CONFIG.appPackage,
            flags: ["FLAG_ACTIVITY_NEW_TASK", "FLAG_ACTIVITY_CLEAR_TOP"]
        });
        sleep(CONFIG.roomCheckDelay);
    } catch (err) {
        printLog("❌ 调起直播间失败: " + err);
    }
}

function checkDetailedLotteryResult() {
    let resultInfo = { isWon: false, details: "" };
    try {
        for (let i = 0; i < 3; i++) {
            let views = className("android.widget.TextView").find();
            if (views && views.length > 0) {
                let capturedTexts = [];
                for (let j = 0; j < views.length; j++) {
                    let t = views.get(j).text();
                    if (t) capturedTexts.push(t.trim());
                }
                
                let fullText = capturedTexts.join(" ");
                
                if (/恭喜.*中奖|中奖|获得.*钻石|福袋中奖|恭喜你中奖/i.test(fullText)) {
                    resultInfo.isWon = true;
                    resultInfo.details = fullText;
                    return resultInfo;
                }
                
                if (/很遗憾|未中奖|与奖品擦肩而过|再接再厉/i.test(fullText)) {
                    resultInfo.isWon = false;
                    resultInfo.details = fullText;
                    return resultInfo;
                }
            }
            sleep(600);
        }
    } catch (e) {}
    return resultInfo;
}

function handleLotteryPopup() {
    try {
        let commentBtn = textContains("去发表评论").findOne(1500);
        if (commentBtn) {
            printLog("💬 发现需回复参与的福袋，直接点击评论并发布...");
            commentBtn.click();
            sleep(1000);

            let sendBtn = textMatches(/发送|发布/i).findOne(1500);
            if (sendBtn) {
                sendBtn.click();
                printLog("✅ 直接点击发布成功！");
            }
        }
    } catch (e) {}
}

// 增强版：完美解决“未能捕获到 EditText 输入框控件”问题
function sendWaitingComment() {
    try {
        printLog("💬 尝试唤起输入框并进行留言...");
        
        // 1. 尝试多关键词匹配底部评论提示条
        let inputHint = textMatches(/说点什么|发个弹幕|聊点什么|弹幕|来和主播聊聊天/i).findOne(1200);
        if (inputHint) {
            inputHint.click();
            sleep(800);
        } else {
            // 如果找不到提示条文本，直接点击主流屏幕底部居左的评论区输入框位置 (可根据手机分辨率微调，默认 X=250, Y=1880)
            click(250, 1880);
            sleep(1000);
        }

        // 2. 动态循环尝试捕获 EditText 控件（给界面弹出输入法和渲染预留时间）
        let chatInput = null;
        for (let attempt = 0; attempt < 3; attempt++) {
            chatInput = className("android.widget.EditText").findOne(800);
            if (chatInput) break;
            // 如果还没出现，再点一次防漏
            click(250, 1880);
            sleep(600);
        }

        let comments = ["冲冲冲！", "好运连连", "中中中！", "沾沾喜气", "来啦来啦", "支持主播"];
        let randomMsg = comments[Math.floor(Math.random() * comments.length)];

        if (chatInput) {
            // 通过无障碍直接赋值，不走剪贴板
            chatInput.setText(randomMsg);
            sleep(500);
            printLog("💬 [互动] 输入文本成功: " + randomMsg);
        } else {
            // 【降级兜底方案】如果依然无法捕获 EditText 节点，直接使用 ADB/Root 模拟键盘输入文字（不经过剪贴板，绝对流畅不弹悬浮窗）
            printLog("⚠️ 未能直接捕获控件，尝试无障碍备用输入法...");
            setText(randomMsg);
            sleep(500);
        }

        // 3. 寻找并点击发送/发布按钮
        let sendBtn = textMatches(/发送|发布/i).findOne(1500);
        if (sendBtn) {
            sendBtn.click();
            printLog("🚀 [互动] 留言发送成功！");
        } else {
            // 如果找不到发送字样，点击输入框右侧常规的发送图标位置（例如 X=980 附近）
            press(980, 1880, 100);
            printLog("🚀 [互动] 坐标触发发送完毕");
        }
    } catch (e) {
        printLog("⚠️ 发送互动留言异常: " + e);
    }
}

function parseLotteryDetails(anchorName, webRid, roomId) {
    let seconds = 0;
    let amountRawNum = "";
    let amountUnit = "";
    let allCapturedTexts = [];

    for (let retry = 0; retry < 4; retry++) {
        try {
            let views = className("android.widget.TextView").find();
            if (views && views.length > 0) {
                allCapturedTexts = [];
                for (let i = 0; i < views.length; i++) {
                    let t = views.get(i).text();
                    if (t) allCapturedTexts.push(t.trim());
                }

                for (let i = 0; i < allCapturedTexts.length; i++) {
                    let txt = allCapturedTexts[i];

                    let timeMatch = txt.match(/(\d{1,2})\s*[:：]\s*(\d{2})/);
                    if (timeMatch && seconds === 0) {
                        let m = parseInt(timeMatch[1], 10);
                        let s = parseInt(timeMatch[2], 10);
                        let calcSec = m * 60 + s;
                        if (calcSec > 0 && calcSec < 3600) {
                            seconds = calcSec;
                        }
                    }

                    if (/^\d+$/.test(txt)) {
                        let numVal = parseInt(txt, 10);
                        if (numVal > 0 && numVal < 100000) {
                            amountRawNum = txt;
                        }
                    }
                    if (txt.indexOf("钻石") !== -1 || txt.indexOf("元") !== -1 || txt.indexOf("抖币") !== -1) {
                        amountUnit = txt;
                    }
                }
            }
        } catch (e) {}

        if (seconds > 0 && amountRawNum) {
            break;
        }
        sleep(500);
    }

    let amountStr = (amountRawNum && amountUnit) ? (amountRawNum + amountUnit) : (amountUnit || (amountRawNum ? (amountRawNum + "钻石") : "未知奖品"));

    if (seconds === 0) {
        seconds = 180; 
        printLog("⚠️ 未能成功提取秒数，按180秒处理");
    }

    let endTime = Date.now() + seconds * 1000;
    
    activeLotteries.push({
        anchor: anchorName,
        amount: amountStr,
        amountRawNum: amountRawNum,
        amountUnit: amountUnit,
        endTime: endTime,
        duration: seconds,
        webRid: webRid,
        roomId: roomId
    });

    totalParticipatedCount++;
    updateStatsUI();
    printLog("📌 [已参与第 " + totalParticipatedCount + "/" + CONFIG.maxParticipateCount + " 个] [" + anchorName + "] | 奖品: " + amountStr + " | 倒计时: " + seconds + "秒");
}

function scanAndHandleAllLotteries(anchorName, webRid, roomId) {
    if (totalParticipatedCount >= CONFIG.maxParticipateCount) return;

    let imgPath = files.path("./lottery_icon.png");
    if (!files.exists(imgPath)) return;
    let template = images.read(imgPath);
    if (!template) return;

    let screenImg = null;
    let processedPoints = []; 

    try {
        let foundCount = 0;
        for (let i = 0; i < 5; i++) {
            if (totalParticipatedCount >= CONFIG.maxParticipateCount) break;

            screenImg = captureScreen();
            if (!screenImg) break;

            let p = images.findImage(screenImg, template, { threshold: 0.70 });
            if (!p) {
                screenImg.recycle();
                break; 
            }

            let isDuplicate = false;
            for (let j = 0; j < processedPoints.length; j++) {
                let dp = processedPoints[j];
                if (Math.abs(p.x - dp.x) < 50 && Math.abs(p.y - dp.y) < 50) {
                    isDuplicate = true;
                    break;
                }
            }

            if (isDuplicate) {
                screenImg.recycle();
                break;
            }

            processedPoints.push(p);
            foundCount++;
            printLog("🎯 发现福袋，坐标: (" + p.x + ", " + p.y + ")");

            click(p.x + 15, p.y + 15);
            sleep(800);
            parseLotteryDetails(anchorName, webRid, roomId);

            handleLotteryPopup();

            let resInfo = checkDetailedLotteryResult();
            if (resInfo.isWon) {
                let winMsg = "🏆 [中奖喜报] [" + anchorName + "] 喜中福袋！结果: " + resInfo.details;
                winningRecords.push(winMsg);
                
                if (resInfo.details) {
                    let numMatch = resInfo.details.match(/(\d+)\s*钻石/);
                    if (numMatch && numMatch[1]) {
                        totalDiamondsWon += parseInt(numMatch[1], 10);
                    } else {
                        let currentTask = activeLotteries[activeLotteries.length - 1];
                        if (currentTask && currentTask.amountRawNum) {
                            let dNum = parseInt(currentTask.amountRawNum, 10);
                            if (!isNaN(dNum)) totalDiamondsWon += dNum;
                        }
                    }
                }
                updateStatsUI();
                printLog(winMsg);
            }

            click(500, 300);
            sleep(1500);

            screenImg.recycle();
        }
    } catch (e) {
        printLog("❌ 遍历异常: " + e);
    } finally {
        if (template) template.recycle();
    }
}

function checkRoom(webRid, roomId, currentCookie) {
    try {
        let queryParam = roomId ? ("room_id=" + roomId) : ("web_rid=" + webRid);
        let targetUrl = "https://live.douyin.com/webcast/room/web/enter/?aid=6383&app_name=douyin_web&live_id=1&device_platform=web&language=zh-CN&" + queryParam;

        let res = http.get(targetUrl, { 
            headers: Object.assign({}, CONFIG.headers, { "Cookie": currentCookie }), 
            timeout: CONFIG.httpTimeout 
        });
        
        let anchorName = "主播";
        if (res.statusCode === 200) {
            let bodyStr = res.body.string();
            let realRoomIdMatch = bodyStr.match(/"id_str"\s*:\s*"(\d+)"/);
            if (realRoomIdMatch && realRoomIdMatch[1]) roomId = realRoomIdMatch[1];
            let anchorMatch = bodyStr.match(/"nickname"\s*:\s*"([^"]+)"/);
            if (anchorMatch) anchorName = anchorMatch[1];
        }

        printLog("🚀 正在进入: [" + anchorName + "]");
        openRoomInApp(webRid, roomId);
        
        printLog("⏳ 等待页面渲染...");
        sleep(CONFIG.roomCheckDelay);

        scanAndHandleAllLotteries(anchorName, webRid, roomId);

    } catch (e) {
        printLog("❌ 探测异常: " + e);
    }
}

// 倒计时与上限互动调度线程
threads.start(function() {
    let lastRandomInteractTime = 0; 

    while (true) {
        sleep(1000);
        if (!isRunning || activeLotteries.length === 0) continue;

        let now = Date.now();

        if (totalParticipatedCount >= CONFIG.maxParticipateCount && activeLotteries.length > 0) {
            if (now - lastRandomInteractTime > 20000) {
                lastRandomInteractTime = now;
                
                let randomIndex = Math.floor(Math.random() * activeLotteries.length);
                let randomTask = activeLotteries[randomIndex];

                printLog("🎲 [已达上限] 随机切换至 [" + randomTask.anchor + "] 进行互动留言...");
                isWaitingForLottery = true;
                openRoomInApp(randomTask.webRid, randomTask.roomId);
                
                sleep(2000);
                sendWaitingComment(); 

                isWaitingForLottery = false;
            }
        }

        for (let i = activeLotteries.length - 1; i >= 0; i--) {
            let task = activeLotteries[i];
            let timeLeft = task.endTime - now;

            if (timeLeft <= 10000 && timeLeft > -5000) {
                isWaitingForLottery = true;

                printLog("⏰ [" + task.anchor + "] 倒计时归零，切回直播间等待开奖...");
                openRoomInApp(task.webRid, task.roomId);
                
                printLog("💬 正在发送等待开奖互动留言...");
                sleep(2000);
                sendWaitingComment();

                printLog("⏳ 等待开奖中...");
                sleep(3500);

                let resInfo = checkDetailedLotteryResult();
                if (resInfo.isWon) {
                    let winMsg = "🏆 [中奖喜报] 成功拿下 [" + task.anchor + "] 福袋！奖品: " + task.amount + " | 详情: " + resInfo.details;
                    winningRecords.push(winMsg);
                    
                    if (resInfo.details) {
                        let numMatch = resInfo.details.match(/(\d+)\s*钻石/);
                        if (numMatch && numMatch[1]) {
                            totalDiamondsWon += parseInt(numMatch[1], 10);
                        } else {
                            let dNum = parseInt(task.amountRawNum, 10);
                            if (!isNaN(dNum)) totalDiamondsWon += dNum;
                        }
                    }

                    updateStatsUI();
                    printLog("🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟");
                    printLog(winMsg);
                    printLog("🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟🌟");
                } else {
                    printLog(" 👀 [" + task.anchor + "] 开奖结束，未中奖。开奖结果详情: " + (resInfo.details || "未捕获到具体文本"));
                }

                activeLotteries.splice(i, 1);
                updateStatsUI(); 
                isWaitingForLottery = false;
                printLog("🔓 开奖处理完毕，恢复状态...");
            }
        }
    }
});

// 主巡航线程
threads.start(function() {
    let currentCookie = storage.get("cookie", "");
    if (!currentCookie) {
        printLog("❌ 错误：未找到 Cookie！");
        return;
    }

    printLog("⚡ 巡航引擎就绪，点击上方【运行】...");
    
    while (true) {
        if (!isRunning) {
            sleep(1000);
            continue;
        }

        if (totalParticipatedCount >= CONFIG.maxParticipateCount) {
            sleep(3000);
            continue;
        }

        if (isWaitingForLottery) {
            sleep(2000);
            continue;
        }

        try {
            let url = buildFeedUrl();
            let res = http.get(url, { 
                headers: Object.assign({}, CONFIG.headers, { "Cookie": currentCookie }), 
                timeout: CONFIG.httpTimeout 
            });
            
            if (res.statusCode === 200) {
                let bodyStr = res.body.string();
                let maxTimeMatch = bodyStr.match(/"max_time":\s*(\d+)/);
                if (maxTimeMatch && maxTimeMatch[1]) maxTimeCursor = parseInt(maxTimeMatch[1]);

                let roomsToScan = [];
                let itemRegex = /"rid"\s*:\s*"([^"]+)"[\s\S]*?"id_str"\s*:\s*"(\d+)"/g;
                let match;
                while ((match = itemRegex.exec(bodyStr)) !== null) {
                    if (match[1]) roomsToScan.push({ webRid: match[1], roomId: match[2] });
                }

                let uniqueRooms = [];
                let seenKeys = new Set();
                roomsToScan.forEach(room => {
                    let key = room.roomId || room.webRid;
                    let lastTime = scannedRidMap.get(key);
                    if (!seenKeys.has(key) && (!lastTime || (Date.now() - lastTime > CONFIG.cooldownTime))) {
                        seenKeys.add(key);
                        uniqueRooms.push(room);
                    }
                });

                printLog("📦 本轮获取到 " + uniqueRooms.length + " 个直播间");

                for (let i = 0; i < uniqueRooms.length; i++) {
                    if (!isRunning || isWaitingForLottery || totalParticipatedCount >= CONFIG.maxParticipateCount) break;

                    let room = uniqueRooms[i];
                    scannedRidMap.set(room.roomId || room.webRid, Date.now());
                    
                    checkRoom(room.webRid, room.roomId, currentCookie);
                    sleep(CONFIG.scanInterval);
                }
            }
        } catch (e) {
            printLog("❌ 巡航异常: " + e);
        }
        sleep(2000);
    }
});

setInterval(() => {}, 1000);