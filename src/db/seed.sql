-- 手术室排程推荐引擎 - 示例数据
-- SQLite3

-- 插入手术类型
INSERT INTO surgery_types (code, name, duration_minutes, required_equipment, complexity_level) VALUES
('APPENDECTOMY', '阑尾切除术', 60, '["laparoscope", "trocar", "cautery"]', 2),
('CHOLECYSTECTOMY', '胆囊切除术', 90, '["laparoscope", "trocar", "cautery", "clipper"]', 2),
('HERNIORRHAPHY', '疝气修补术', 75, '["mesh", "sutures", "cautery"]', 2),
('THYROIDECTOMY', '甲状腺切除术', 120, '["neurosurgical_microscope", "nerve_monitor", "cautery"]', 3),
('GASTRECTOMY', '胃切除术', 180, '["laparoscope", "stapler", "cautery"]', 4),
('COLON_RESECTION', '结肠切除术', 150, '["laparoscope", "stapler", "cautery"]', 3),
('CESAREAN', '剖宫产术', 60, '["fetal_monitor", "cautery", "sutures"]', 2),
('ARTHROSCOPY_KNEE', '膝关节镜', 45, '["arthroscope", "shaver", "cautery"]', 2),
('HYSTERECTOMY', '子宫切除术', 120, '["laparoscope", "vessel_sealer", "cautery"]', 3),
('PROSTATECTOMY', '前列腺切除术', 150, '["laparoscope", "vessel_sealer", "nerve_monitor"]', 4);

-- 插入手术室
INSERT INTO operating_rooms (code, name, floor, room_type, equipment, status) VALUES
('OR01', '1号手术室', '3F', 'laminar', '["anesthesia_machine", "monitor", "defibrillator", "laparoscope_tower"]', 'active'),
('OR02', '2号手术室', '3F', 'laminar', '["anesthesia_machine", "monitor", "defibrillator", "laparoscope_tower"]', 'active'),
('OR03', '3号手术室', '4F', 'general', '["anesthesia_machine", "monitor", "defibrillator"]', 'active'),
('OR04', '4号手术室', '4F', 'cardiac', '["anesthesia_machine", "monitor", "defibrillator", "cardiac_bypass_machine", "intra_aortic_balloon"]', 'active'),
('OR05', '5号手术室', '5F', 'neuro', '["anesthesia_machine", "monitor", "defibrillator", "neurosurgical_microscope", "neuronavigation"]', 'active');

-- 插入麻醉师
INSERT INTO anesthetists (code, name, title, qualification_level, status) VALUES
('ANES001', '张明', 'attending', 5, 'active'),
('ANES002', '李华', 'attending', 4, 'active'),
('ANES003', '王芳', 'associate', 3, 'active'),
('ANES004', '刘强', 'associate', 3, 'active'),
('ANES005', '陈静', 'resident', 2, 'active');

-- 插入医生资质（麻醉师可配合的手术类型）
-- 张明（ID=1）- 高级麻醉师，可配合所有手术
INSERT INTO doctor_qualifications (doctor_id, doctor_type, surgery_type_id, qualification_level, certified_at) VALUES
(1, 'anesthetist', 1, 5, '2015-01-01'),
(1, 'anesthetist', 2, 5, '2015-01-01'),
(1, 'anesthetist', 3, 5, '2015-01-01'),
(1, 'anesthetist', 4, 5, '2015-01-01'),
(1, 'anesthetist', 5, 5, '2015-01-01'),
(1, 'anesthetist', 6, 5, '2015-01-01'),
(1, 'anesthetist', 7, 5, '2015-01-01'),
(1, 'anesthetist', 8, 5, '2015-01-01'),
(1, 'anesthetist', 9, 5, '2015-01-01'),
(1, 'anesthetist', 10, 5, '2015-01-01');

-- 李华（ID=2）- 可配合普通手术
INSERT INTO doctor_qualifications (doctor_id, doctor_type, surgery_type_id, qualification_level, certified_at) VALUES
(2, 'anesthetist', 1, 4, '2017-06-01'),
(2, 'anesthetist', 2, 4, '2017-06-01'),
(2, 'anesthetist', 3, 4, '2017-06-01'),
(2, 'anesthetist', 6, 4, '2017-06-01'),
(2, 'anesthetist', 7, 4, '2017-06-01'),
(2, 'anesthetist', 8, 4, '2017-06-01');

-- 王芳（ID=3）- 可配合中等复杂手术
INSERT INTO doctor_qualifications (doctor_id, doctor_type, surgery_type_id, qualification_level, certified_at) VALUES
(3, 'anesthetist', 1, 3, '2019-03-01'),
(3, 'anesthetist', 2, 3, '2019-03-01'),
(3, 'anesthetist', 3, 3, '2019-03-01'),
(3, 'anesthetist', 4, 3, '2020-01-01'),
(3, 'anesthetist', 6, 3, '2019-03-01'),
(3, 'anesthetist', 7, 3, '2019-03-01'),
(3, 'anesthetist', 8, 3, '2019-03-01'),
(3, 'anesthetist', 9, 3, '2020-06-01');

-- 刘强（ID=4）- 可配合简单手术
INSERT INTO doctor_qualifications (doctor_id, doctor_type, surgery_type_id, qualification_level, certified_at) VALUES
(4, 'anesthetist', 1, 3, '2020-01-01'),
(4, 'anesthetist', 3, 3, '2020-01-01'),
(4, 'anesthetist', 7, 3, '2020-01-01'),
(4, 'anesthetist', 8, 3, '2020-01-01');

-- 陈静（ID=5）- 住院医，只能配合简单手术
INSERT INTO doctor_qualifications (doctor_id, doctor_type, surgery_type_id, qualification_level, certified_at) VALUES
(5, 'anesthetist', 1, 2, '2023-01-01'),
(5, 'anesthetist', 7, 2, '2023-01-01'),
(5, 'anesthetist', 8, 2, '2023-01-01');

-- 插入器械
INSERT INTO equipment (code, name, equipment_type, quantity, available_quantity, status, location) VALUES
('LAP001', '腹腔镜系统', 'laparoscope', 3, 2, 'active', '3F器械室'),
('TRO001', '穿刺套件', 'trocar', 10, 8, 'active', '3F器械室'),
('CAU001', '电刀主机', 'cautery', 5, 4, 'active', '3F器械室'),
('MON001', '多参数监护仪', 'monitor', 6, 5, 'active', '手术室'),
('ANE001', '麻醉机', 'anesthesia_machine', 5, 4, 'active', '手术室'),
('DEF001', '除颤仪', 'defibrillator', 4, 3, 'active', '手术室'),
('MIC001', '神经外科显微镜', 'neurosurgical_microscope', 1, 1, 'active', '5F手术室'),
('NER001', '神经监测仪', 'nerve_monitor', 2, 1, 'active', '5F手术室'),
('ART001', '关节镜系统', 'arthroscope', 2, 1, 'active', '4F器械室'),
('STAP001', '腔镜吻合器', 'stapler', 4, 3, 'active', '3F器械室'),
('CLIP001', '止血夹', 'clipper', 20, 15, 'active', '3F器械室'),
('MESH001', '疝气补片', 'mesh', 15, 12, 'active', '4F器械室'),
('SUT001', '缝合线套装', 'sutures', 50, 40, 'active', '3F器械室'),
('VAS001', '血管闭合系统', 'vessel_sealer', 3, 2, 'active', '3F器械室'),
('FET001', '胎儿监护仪', 'fetal_monitor', 3, 2, 'active', '5F手术室');

-- 手术室器械分配
INSERT INTO room_equipment (room_id, equipment_id, quantity) VALUES
(1, 1, 1), (1, 2, 2), (1, 3, 1), (1, 4, 1), (1, 5, 1), (1, 6, 1), (1, 13, 5),
(2, 1, 1), (2, 2, 2), (2, 3, 1), (2, 4, 1), (2, 5, 1), (2, 6, 1), (2, 10, 1), (2, 11, 3), (2, 13, 5),
(3, 3, 1), (3, 4, 1), (3, 5, 1), (3, 6, 1), (3, 12, 3), (3, 13, 5),
(4, 3, 1), (4, 4, 1), (4, 5, 1), (4, 6, 1), (4, 13, 5),
(5, 3, 1), (5, 4, 1), (5, 5, 1), (5, 6, 1), (5, 7, 1), (5, 8, 1), (5, 13, 5);

-- 插入手术申请（10个待排手术申请）
-- 使用 2026-05-06 作为示例日期
INSERT INTO surgeries (his_application_id, patient_name, patient_id, gender, age, surgery_type_id, surgeon_id, surgeon_name, applied_at, scheduled_date, urgency_level, status, notes) VALUES
('HIS20260506001', '王建国', 'P10001', 'M', 58, 1, 101, '赵主任', '2026-05-05 09:30:00', '2026-05-06', 2, 'pending', '慢性阑尾炎急性发作'),
('HIS20260506002', '李梅花', 'P10002', 'F', 45, 2, 102, '钱主任', '2026-05-05 10:15:00', '2026-05-06', 2, 'pending', '胆囊结石伴胆囊炎'),
('HIS20260506003', '张伟', 'P10003', 'M', 35, 3, 103, '孙主任', '2026-05-05 11:00:00', '2026-05-06', 3, 'pending', '右侧腹股沟疝'),
('HIS20260506004', '刘晓芳', 'P10004', 'F', 52, 4, 104, '周主任', '2026-05-05 14:20:00', '2026-05-06', 1, 'pending', '甲状腺左侧结节需活检'),
('HIS20260506005', '陈大明', 'P10005', 'M', 67, 5, 105, '吴主任', '2026-05-04 16:00:00', '2026-05-06', 1, 'pending', '胃癌早期，建议尽快手术'),
('HIS20260506006', '赵红', 'P10006', 'F', 28, 7, 106, '郑主任', '2026-05-05 08:00:00', '2026-05-06', 1, 'pending', '二胎剖宫产'),
('HIS20260506007', '孙强', 'P10007', 'M', 42, 8, 107, '王副主任', '2026-05-05 15:30:00', '2026-05-06', 3, 'pending', '左膝关节疼痛伴活动受限'),
('HIS20260506008', '周莉', 'P10008', 'F', 48, 9, 108, '冯主任', '2026-05-04 09:00:00', '2026-05-06', 2, 'pending', '子宫肌瘤，子宫增大如孕10周'),
('HIS20260506009', '吴磊', 'P10009', 'M', 55, 6, 109, '陈副主任', '2026-05-05 13:45:00', '2026-05-06', 2, 'pending', '升结肠占位性病变'),
('HIS20260506010', '郑刚', 'P10010', 'M', 72, 10, 110, '林主任', '2026-05-03 10:00:00', '2026-05-06', 1, 'pending', '前列腺增生伴排尿困难');

-- 插入已排程的手术（用于测试手术室占用）
INSERT INTO room_schedules (room_id, surgery_id, surgery_type_id, date, start_time, end_time, status) VALUES
(1, NULL, 1, '2026-05-06', '08:00', '09:00', 'scheduled'),   -- 8-9点已有预约
(1, NULL, 2, '2026-05-06', '09:30', '11:00', 'scheduled'),   -- 9:30-11点已有预约
(2, NULL, 7, '2026-05-06', '08:30', '09:30', 'scheduled'),   -- 2号手术室8:30-9:30
(3, NULL, 3, '2026-05-06', '07:30', '08:45', 'scheduled'),   -- 3号手术室7:30-8:45
(3, NULL, 8, '2026-05-06', '10:00', '10:45', 'scheduled'),   -- 3号手术室10:00-10:45
(4, NULL, 5, '2026-05-06', '09:00', '12:00', 'scheduled');   -- 4号手术室9:00-12:00大型手术

-- 插入一些推荐历史
INSERT INTO recommendation_history (surgery_id, room_id, recommended_time, anesthetist_id, wait_minutes, score, status) VALUES
(1, 1, '2026-05-06 11:30', 1, 30, 85.5, 'recommended'),
(2, 1, '2026-05-06 14:00', 2, 45, 78.2, 'recommended'),
(3, 3, '2026-05-06 11:00', 3, 15, 92.1, 'recommended');
