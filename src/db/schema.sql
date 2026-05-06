-- 手术室排程推荐引擎 - 数据库 Schema
-- SQLite3

-- 手术类型表
CREATE TABLE IF NOT EXISTS surgery_types (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,           -- 手术类型代码，如 'APPENDECTOMY'
    name TEXT NOT NULL,                  -- 手术类型名称，如 '阑尾切除术'
    duration_minutes INTEGER NOT NULL,   -- 预计手术时长（分钟）
    required_equipment TEXT,              -- 需要的器械类型（JSON数组），如 '["laparoscope", "trocar"]'
    complexity_level INTEGER DEFAULT 1,  -- 复杂程度 1-5
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 手术室表
CREATE TABLE IF NOT EXISTS operating_rooms (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,           -- 手术室代码，如 'OR01'
    name TEXT NOT NULL,                   -- 手术室名称，如 '1号手术室'
    floor TEXT,                           -- 所在楼层
    room_type TEXT DEFAULT 'general',     -- 手术室类型：general, laminar, cardiac, neuro
    equipment TEXT,                       -- 固定设备（JSON数组）
    status TEXT DEFAULT 'active',         -- 状态：active, maintenance, inactive
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 麻醉师表
CREATE TABLE IF NOT EXISTS anesthetists (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,           -- 麻醉师代码，如 'ANES001'
    name TEXT NOT NULL,                   -- 麻醉师姓名
    title TEXT,                           -- 职称：attending, associate, resident
    qualification_level INTEGER DEFAULT 1, -- 资质等级 1-5
    status TEXT DEFAULT 'active',          -- 状态：active, off_duty, on_leave
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 医生资质表（哪些麻醉师可以配合哪些手术类型）
CREATE TABLE IF NOT EXISTS doctor_qualifications (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    doctor_id INTEGER NOT NULL,           -- 医生ID（可以是麻醉师或主刀医生）
    doctor_type TEXT NOT NULL,            -- 医生类型：anesthetist, surgeon
    surgery_type_id INTEGER NOT NULL,     -- 手术类型ID
    qualification_level INTEGER DEFAULT 1, -- 资质等级
    certified_at TEXT,                    -- 获得资质日期
    expires_at TEXT,                      -- 过期日期
    FOREIGN KEY (doctor_id) REFERENCES anesthetists(id),
    FOREIGN KEY (surgery_type_id) REFERENCES surgery_types(id),
    UNIQUE(doctor_id, doctor_type, surgery_type_id)
);

-- 器械表
CREATE TABLE IF NOT EXISTS equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    code TEXT NOT NULL UNIQUE,            -- 器械代码
    name TEXT NOT NULL,                   -- 器械名称
    equipment_type TEXT NOT NULL,         -- 器械类型，如 'laparoscope', 'trocar', 'cautery'
    quantity INTEGER DEFAULT 0,            -- 库存数量
    available_quantity INTEGER DEFAULT 0, -- 可用数量
    status TEXT DEFAULT 'active',          -- 状态：active, under_maintenance, retired
    location TEXT,                         -- 存放位置
    created_at TEXT DEFAULT CURRENT_TIMESTAMP
);

-- 手术申请表（来自HIS）
CREATE TABLE IF NOT EXISTS surgeries (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    his_application_id TEXT NOT NULL UNIQUE, -- HIS系统中的申请单号
    patient_name TEXT NOT NULL,               -- 患者姓名（模拟数据）
    patient_id TEXT,                          -- 患者ID
    gender TEXT,                              -- 性别：M, F
    age INTEGER,                              -- 年龄
    surgery_type_id INTEGER NOT NULL,         -- 手术类型ID
    surgeon_id INTEGER,                       -- 主刀医生ID
    surgeon_name TEXT,                        -- 主刀医生姓名
    anesthetist_id INTEGER,                  -- 指定的麻醉师ID（可为空）
    applied_at TEXT NOT NULL,                 -- 申请时间
    scheduled_date TEXT,                      -- 计划手术日期
    scheduled_time TEXT,                      -- 计划手术时间
    urgency_level INTEGER DEFAULT 3,          -- 紧急程度 1-5（1最高）
    status TEXT DEFAULT 'pending',           -- 状态：pending, recommended, scheduled, in_progress, completed, cancelled
    notes TEXT,                               -- 备注
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (surgery_type_id) REFERENCES surgery_types(id),
    FOREIGN KEY (anesthetist_id) REFERENCES anesthetists(id)
);

-- 手术室排班表
CREATE TABLE IF NOT EXISTS room_schedules (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL,              -- 手术室ID
    surgery_id INTEGER,                      -- 手术申请ID（可为空表示空闲）
    surgery_type_id INTEGER,                 -- 手术类型ID
    date TEXT NOT NULL,                      -- 排班日期
    start_time TEXT NOT NULL,               -- 开始时间 HH:MM
    end_time TEXT NOT NULL,                 -- 结束时间 HH:MM
    status TEXT DEFAULT 'scheduled',         -- 状态：scheduled, in_progress, completed, cancelled
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (room_id) REFERENCES operating_rooms(id),
    FOREIGN KEY (surgery_id) REFERENCES surgeries(id)
);

-- 器械分配表（手术需要哪些器械，手术室有哪些器械）
CREATE TABLE IF NOT EXISTS room_equipment (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    room_id INTEGER NOT NULL,
    equipment_id INTEGER NOT NULL,
    quantity INTEGER DEFAULT 1,              -- 该手术室配备的数量
    FOREIGN KEY (room_id) REFERENCES operating_rooms(id),
    FOREIGN KEY (equipment_id) REFERENCES equipment(id),
    UNIQUE(room_id, equipment_id)
);

-- 推荐历史表
CREATE TABLE IF NOT EXISTS recommendation_history (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    surgery_id INTEGER NOT NULL,            -- 手术申请ID
    room_id INTEGER,                         -- 推荐的手术室ID
    recommended_time TEXT,                   -- 推荐的时间
    anesthetist_id INTEGER,                  -- 推荐的麻醉师
    wait_minutes INTEGER,                    -- 预计等待时间
    score REAL,                              -- 推荐评分
    status TEXT DEFAULT 'recommended',       -- 状态：recommended, accepted, rejected
    created_at TEXT DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (surgery_id) REFERENCES surgeries(id),
    FOREIGN KEY (room_id) REFERENCES operating_rooms(id)
);

-- 创建索引
CREATE INDEX IF NOT EXISTS idx_surgeries_status ON surgeries(status);
CREATE INDEX IF NOT EXISTS idx_surgeries_date ON surgeries(scheduled_date);
CREATE INDEX IF NOT EXISTS idx_surgeries_type ON surgeries(surgery_type_id);
CREATE INDEX IF NOT EXISTS idx_room_schedules_date ON room_schedules(date);
CREATE INDEX IF NOT EXISTS idx_room_schedules_room ON room_schedules(room_id);
CREATE INDEX IF NOT EXISTS idx_doctor_qualifications_doctor ON doctor_qualifications(doctor_id, doctor_type);
