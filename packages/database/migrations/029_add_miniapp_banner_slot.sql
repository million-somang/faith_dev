-- 미니앱 팝업(/app/*) 하단 실광고 배너 슬롯 추가 (AdSense 심사 통과 후 관리자에서 is_active = 1로 활성화)
INSERT OR IGNORE INTO banner_slots (slot_key, name, width, height, description, is_active) VALUES
    ('miniapp_game_bottom', '미니앱 게임 하단 배너', 728, 90, '미니앱 팝업 하단 실광고 슬롯 (AdSense 심사 통과 후 관리자에서 활성화)', 0);
