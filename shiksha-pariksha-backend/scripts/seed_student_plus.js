/**
 * Demo data for the Student Plus portal.
 *
 * Creates a Student Plus guardian linked to the two demo students and fills
 * attendance, calendar, diary, marks, requests, leaves, pick-up persons and
 * achievements around today's date. Safe to run again: it refreshes the
 * demo rows for these two students and leaves everything else alone.
 *
 * Needs: npm run migrate  (migration 009) and npm run seed  (demo students).
 * Usage: npm run seed:student-plus
 */
const bcrypt = require('bcryptjs');
require('dotenv').config();
const db = require('../src/config/db');

const PARENT = {
  full_name: 'Meena Kumar',
  email: 'studentplus@shiksha.local',
  phone: '9000000006',
  password: 'StudentPlus@123',
};

const CHILDREN = [
  {
    email: 'student@shiksha.local', name: 'Rahul Kumar', adm: 'SA1001', dob: '2012-05-03', gender: 'Male',
    blood: 'B+', relation: 'mother', bias: 6,
  },
  {
    email: 'student2@shiksha.local', name: 'Amit Singh', adm: 'SA1002', dob: '2013-08-21', gender: 'Male',
    blood: 'O+', relation: 'mother', bias: 2,
  },
];

const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };

async function ensureUser(u, role) {
  const found = await db.query('SELECT id FROM users WHERE LOWER(email) = LOWER($1)', [u.email]);
  if (found.rowCount) return found.rows[0].id;
  const hash = await bcrypt.hash(u.password, 10);
  const r = await db.query(
    `INSERT INTO users (full_name, email, phone, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
    [u.full_name || u.name, u.email, u.phone || null, hash, role]
  );
  return r.rows[0].id;
}

async function main() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // ── People ──────────────────────────────────────────────────
  const parentId = await ensureUser(PARENT, 'student_plus');
  // The demo login always has the documented password (also for an account
  // that already existed under the old name).
  await db.query(
    `UPDATE users SET password_hash = $2, role = 'student_plus', is_active = TRUE WHERE id = $1`,
    [parentId, await bcrypt.hash(PARENT.password, 10)]
  );

  const kids = [];
  for (const c of CHILDREN) {
    const id = await ensureUser({ ...c, full_name: c.name, password: 'Student@123' }, 'student');
    await db.query(
      `INSERT INTO student_profiles (user_id, class_level, section, school_name, board)
       VALUES ($1, 10, 'A', 'Shiksha Abhyas Model School', 'CBSE') ON CONFLICT DO NOTHING`,
      [id]
    );
    await db.query(
      `INSERT INTO parent_student_links (parent_user_id, student_user_id, relation)
       VALUES ($1, $2, $3) ON CONFLICT DO NOTHING`,
      [parentId, id, c.relation]
    );
    kids.push({ ...c, id });
  }
  const ids = kids.map((k) => k.id);

  // Start clean for these students (demo rows only).
  await db.query('DELETE FROM pp_attendance WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_marks WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_achievements WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_authorized_persons WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_leaves WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_requests WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_feedback WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_activities WHERE student_user_id = ANY($1)', [ids]);
  await db.query('DELETE FROM pp_diary WHERE student_user_id = ANY($1)', [ids]);
  await db.query(`DELETE FROM pp_diary WHERE created_by IS NULL AND class_level = 10 AND section = 'A'`);
  await db.query(
    `DELETE FROM notifications WHERE created_by IS NULL AND target_role = 'student_plus'`
  );

  // ── School ──────────────────────────────────────────────────
  await db.query(
    `INSERT INTO pp_school (id, name, region, phone, email, website, address, udise_code, board_affiliation, established)
     VALUES (1, 'Shiksha Abhyas Model School', 'RAIPUR', '0771-2000000', 'office@shiksha.local',
             'https://shiksha.local', 'Civil Lines, Raipur, Chhattisgarh, 492001', '22000000000', 'CBSE', '1998')
     ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name`
  );

  // ── Student details ─────────────────────────────────────────
  for (const k of kids) {
    await db.query(
      `INSERT INTO pp_student_details (student_user_id, admission_no, dob, gender, blood_group, mother_tongue,
          permanent_address, correspondence_address, class_teacher_name, class_teacher_phone)
       VALUES ($1, $2, $3, $4, $5, 'Hindi', 'House 12, Shanti Nagar, Raipur 492001',
               'House 12, Shanti Nagar, Raipur 492001', 'Priya Sharma', '9000000002')
       ON CONFLICT (student_user_id) DO UPDATE SET admission_no = EXCLUDED.admission_no, dob = EXCLUDED.dob`,
      [k.id, k.adm, k.dob, k.gender, k.blood]
    );
  }

  // ── Calendar: Sundays, 2nd Saturdays, festivals, events ─────
  const start = addDays(today, -110);
  const end = addDays(today, 130);
  for (let d = new Date(start); d <= end; d = addDays(d, 1)) {
    const dow = d.getDay();
    const title = dow === 0 ? 'Sunday' : dow === 6 && d.getDate() >= 8 && d.getDate() <= 14 ? 'Second Saturday' : null;
    if (title) {
      await db.query(
        `INSERT INTO pp_calendar_events (event_date, title, kind) VALUES ($1, $2, 'holiday')
         ON CONFLICT (event_date, title) DO NOTHING`,
        [iso(d), title]
      );
    }
  }
  const fixed = [
    ['2026-12-25', null, 'Christmas Day', 'holiday'],
    ['2026-12-26', '2027-01-03', 'Winter Vacation', 'holiday'],
    ['2027-01-14', null, 'Makar Sankranti', 'holiday'],
    ['2027-01-26', null, 'Republic Day', 'holiday'],
    [iso(addDays(today, 8)), null, 'Parent-Teacher Meeting', 'meeting'],
    [iso(addDays(today, 20)), null, 'Annual Day Rehearsal', 'event'],
    [iso(addDays(today, 40)), iso(addDays(today, 45)), 'Pre-Board Exams', 'exam'],
  ];
  for (const [date, endDate, title, kind] of fixed) {
    await db.query(
      `INSERT INTO pp_calendar_events (event_date, end_date, title, kind) VALUES ($1, $2, $3, $4)
       ON CONFLICT (event_date, title) DO NOTHING`,
      [date, endDate, title, kind]
    );
  }
  const holidays = new Set(
    (await db.query(
      `SELECT to_char(d::date, 'YYYY-MM-DD') AS date
         FROM pp_calendar_events e
         CROSS JOIN LATERAL generate_series(e.event_date, COALESCE(e.end_date, e.event_date), '1 day') d
        WHERE e.kind = 'holiday'`
    )).rows.map((r) => r.date)
  );

  // ── Attendance: school days of the last ~100 days ───────────
  let marked = 0;
  for (const [ki, k] of kids.entries()) {
    let n = 0;
    for (let d = addDays(today, -100); d <= today; d = addDays(d, 1)) {
      if (holidays.has(iso(d))) continue;
      n += 1;
      const r = (n * 7 + ki * 13 + k.bias) % 29;
      // The last two weeks are all present, so the demo shows an attendance streak.
      const recent = d >= addDays(today, -14);
      const status = recent ? 'present' : r === 0 ? 'absent' : r === 9 ? 'medical_leave' : r === 17 ? 'on_duty'
        : r === 23 ? 'leave' : r === 26 ? 'permitted_leave' : 'present';
      await db.query(
        `INSERT INTO pp_attendance (student_user_id, att_date, status) VALUES ($1, $2, $3)
         ON CONFLICT (student_user_id, att_date) DO NOTHING`,
        [k.id, iso(d), status]
      );
      marked += 1;
    }
  }

  // ── Diary ───────────────────────────────────────────────────
  const homework = [
    ['Mathematics', 'Exercise 4.2, questions 1 to 8', 'Solve in the notebook and revise the formulas.'],
    ['Science', 'Draw and label the animal cell', 'Use a pencil and colour the parts.'],
    ['English', 'Write a letter to your principal', 'Ask for a day of leave. 150 words.'],
    ['Hindi', 'पाठ 5 के प्रश्न-उत्तर', 'सभी प्रश्न अपनी कॉपी में लिखिए।'],
    ['Social Science', 'Map work: rivers of India', 'Mark five major rivers on the outline map.'],
  ];
  for (let i = 0; i < homework.length; i++) {
    await db.query(
      `INSERT INTO pp_diary (class_level, section, category, subject, title, body, entry_date)
       VALUES (10, 'A', 'homework', $1, $2, $3, $4)`,
      [homework[i][0], homework[i][1], homework[i][2], iso(addDays(today, -i))]
    );
  }
  await db.query(
    `INSERT INTO pp_diary (class_level, section, category, title, body, entry_date) VALUES
       (10, 'A', 'notice', 'Winter uniform from Monday', 'Students should wear the full winter uniform from next Monday.', $1),
       (10, 'A', 'activity', 'Science exhibition', 'Class 10 will present models in the school hall. Bring your project by Friday.', $2)`,
    [iso(addDays(today, -1)), iso(addDays(today, -3))]
  );
  await db.query(
    `INSERT INTO pp_diary (student_user_id, category, subject, title, body, entry_date) VALUES
       ($1, 'indiscipline', NULL, 'Late to class twice this week', 'Rahul reached class after the bell on Tuesday and Thursday. Please help him plan the morning.', $3),
       ($2, 'low_attendance', NULL, 'Attendance needs attention', 'Amit has missed several days this month. Regular attendance will help him keep up.', $3)`,
    [kids[0].id, kids[1].id, iso(addDays(today, -2))]
  );

  // ── Marks ───────────────────────────────────────────────────
  const subjects = ['Mathematics', 'Science', 'English', 'Hindi', 'Social Science'];
  const grade = (p) => (p >= 90 ? 'A1' : p >= 80 ? 'A2' : p >= 70 ? 'B1' : p >= 60 ? 'B2' : p >= 50 ? 'C1' : 'C2');
  for (const [ki, k] of kids.entries()) {
    // [class, exam, days ago, max marks, base %] - Class 9 is last year.
    const exams = [
      [10, 'Unit Test 1', 75, 25, 70],
      [10, 'Half Yearly', 25, 80, 74],
      [9, 'Half Yearly', 230, 80, 72],
      [9, 'Annual Exam', 120, 100, 76],
    ];
    for (const [cls, exam, daysAgo, max, base] of exams) {
      for (const [si, subject] of subjects.entries()) {
        const pct = Math.min(98, base + ((si * 9 + ki * 7 + k.bias) % 22));
        const got = Math.round((pct / 100) * max * 2) / 2;
        await db.query(
          `INSERT INTO pp_marks (student_user_id, class_level, exam_name, exam_date, subject, marks_obtained, max_marks, grade)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [k.id, cls, exam, iso(addDays(today, -daysAgo)), subject, got, max, grade((got / max) * 100)]
        );
      }
    }
  }

  // ── Achievements ────────────────────────────────────────────
  await db.query(
    `INSERT INTO pp_achievements (student_user_id, title, description, category, awarded_on) VALUES
       ($1, 'Science Quiz: Runner-up', 'Second place in the inter-school science quiz.', 'academic', $3),
       ($1, 'Best Discipline of the Month', 'Chosen by the class teacher for October.', 'discipline', $4),
       ($2, 'Perfect Attendance', 'No absence for a full term.', 'discipline', $3)`,
    [kids[0].id, kids[1].id, iso(addDays(today, -30)), iso(addDays(today, -55))]
  );

  // ── Pick-up persons ─────────────────────────────────────────
  for (const k of kids) {
    await db.query(
      `INSERT INTO pp_authorized_persons (student_user_id, name, relation, phone, address) VALUES
         ($1, 'Mahesh Kumar', 'Father', '9000000011', 'House 12, Shanti Nagar, Raipur'),
         ($1, 'Meena Kumar', 'Mother', '9000000006', 'House 12, Shanti Nagar, Raipur')`,
      [k.id]
    );
  }


  // ── Syllabus (class 10) ─────────────────────────────────────
  const syllabus = {
    Mathematics: [
      ['Real Numbers', ['Euclid\'s division lemma', 'Fundamental theorem of arithmetic', 'Irrational numbers']],
      ['Polynomials', ['Zeroes of a polynomial', 'Relationship between zeroes and coefficients']],
      ['Linear Equations', ['Graphical method', 'Substitution and elimination', 'Word problems']],
      ['Quadratic Equations', ['Factorisation', 'Quadratic formula', 'Nature of roots']],
      ['Trigonometry', ['Trigonometric ratios', 'Identities', 'Heights and distances']],
    ],
    Science: [
      ['Chemical Reactions', ['Types of reactions', 'Balancing equations', 'Corrosion and rancidity']],
      ['Life Processes', ['Nutrition', 'Respiration', 'Transportation', 'Excretion']],
      ['Light', ['Reflection', 'Refraction', 'Lenses and mirrors']],
    ],
    English: [
      ['A Letter to God', ['Reading comprehension', 'Theme and tone']],
      ['Writing Skills', ['Formal letters', 'Notice and article writing']],
      ['Grammar', ['Tenses', 'Reported speech', 'Editing and omission']],
    ],
    Hindi: [
      ['साखी', ['दोहों का भावार्थ', 'कबीर का जीवन']],
      ['व्याकरण', ['संधि', 'समास', 'मुहावरे']],
      ['लेखन कौशल', ['औपचारिक पत्र', 'अनुच्छेद लेखन']],
    ],
    'Social Science': [
      ['Rise of Nationalism in Europe', ['French Revolution', 'Unification of Germany and Italy']],
      ['Resources and Development', ['Types of resources', 'Land use', 'Soil types']],
      ['Power Sharing', ['Belgium and Sri Lanka', 'Forms of power sharing']],
    ],
  };
  for (const [subject, units] of Object.entries(syllabus)) {
    for (const [i, [title, topics]] of units.entries()) {
      await db.query(
        `INSERT INTO pp_syllabus (class_level, subject, unit_no, unit_title, topics, term)
         VALUES (10, $1, $2, $3, $4, $5)
         ON CONFLICT (class_level, subject, unit_no)
         DO UPDATE SET unit_title = EXCLUDED.unit_title, topics = EXCLUDED.topics, term = EXCLUDED.term`,
        [subject, i + 1, title, topics, i < 3 ? 'Term 1' : 'Term 2']
      );
    }
  }

  // ── Learning feedback ───────────────────────────────────────
  const feedbackRows = [
    ['Mathematics', 'Priya Sharma', 5, 'Solves problems step by step with confidence.', 'Try a few extra word problems each week.'],
    ['Science', 'Anil Verma', 4, 'Asks thoughtful questions and enjoys experiments.', 'Practise labelled diagrams for faster revision.'],
    ['English', 'Neha Gupta', 4, 'Writes clear paragraphs with good ideas.', 'Read aloud daily to grow fluency.'],
  ];
  for (const k of kids) {
    for (const [subject, teacher, rating, strengths, next] of feedbackRows) {
      await db.query(
        `INSERT INTO pp_feedback (student_user_id, subject, teacher_name, rating, strengths, next_steps, term, feedback_date)
         VALUES ($1, $2, $3, $4, $5, $6, 'Term 1', $7)`,
        [k.id, subject, teacher, rating, strengths, next, iso(addDays(today, -14))]
      );
    }
  }

  // ── Co-curricular activities ────────────────────────────────
  await db.query(
    `INSERT INTO pp_activities (student_user_id, name, category, role_or_level, description, activity_date) VALUES
       ($1, 'Inter-school Football', 'sports', 'Team member', 'Played in the district-level tournament.', $3),
       ($1, 'Science Club', 'club', 'Member', 'Takes part in weekly experiments.', $4),
       ($1, 'Tree Plantation Drive', 'community', 'Volunteer', 'Planted saplings around the school.', $5),
       ($2, 'Drawing Competition', 'arts', 'Second prize', 'Zonal level competition.', $3),
       ($2, 'Debate Club', 'club', 'Member', 'Joins Friday debate sessions.', $4)`,
    [kids[0].id, kids[1].id, iso(addDays(today, -35)), iso(addDays(today, -20)), iso(addDays(today, -60))]
  );

  // ── Gallery (demo photos from picsum.photos) ────────────────
  await db.query(`DELETE FROM pp_gallery WHERE image_url LIKE 'https://picsum.photos/%'`);
  const photos = [
    ['Annual Sports Day', 'Races and relays on the school ground.', 'sports', null, -12],
    ['Science Exhibition', 'Class 10 models and experiments.', 'science', 10, -9],
    ['Independence Day', 'Flag hoisting and cultural programme.', 'flag', null, -110],
    ['Art Competition', 'Colourful entries from every class.', 'art', null, -25],
    ['Children\'s Day', 'A day of games and fun.', 'children', null, -20],
    ['Cultural Evening', 'Songs, dance and drama on stage.', 'stage', null, -45],
  ];
  for (const [title, caption, seed, cls, daysAgo] of photos) {
    await db.query(
      `INSERT INTO pp_gallery (class_level, title, caption, image_url, event_date) VALUES ($1, $2, $3, $4, $5)`,
      [cls, title, caption, `https://picsum.photos/seed/${seed}/600/420`, iso(addDays(today, daysAgo))]
    );
  }

  // ── Requests (one answered, one waiting) ────────────────────
  const r1 = await db.query(
    `INSERT INTO pp_requests (parent_user_id, student_user_id, category, subject, status, created_at, updated_at)
     VALUES ($1, $2, 'transport', 'Change of bus stop', 'resolved', NOW() - INTERVAL '6 days', NOW() - INTERVAL '5 days')
     RETURNING id`,
    [parentId, kids[0].id]
  );
  await db.query(
    `INSERT INTO pp_request_messages (request_id, sender, message, created_at) VALUES
       ($1, 'parent', 'Please change Rahul''s bus stop to Shanti Nagar Chowk from next week.', NOW() - INTERVAL '6 days'),
       ($1, 'school', 'Done. The new stop is active from Monday. The bus reaches the chowk at 7:40 am.', NOW() - INTERVAL '5 days')`,
    [r1.rows[0].id]
  );
  const r2 = await db.query(
    `INSERT INTO pp_requests (parent_user_id, student_user_id, category, subject, status, created_at, updated_at)
     VALUES ($1, $2, 'fee', 'Fee receipt for last quarter', 'active', NOW() - INTERVAL '1 day', NOW() - INTERVAL '1 day')
     RETURNING id`,
    [parentId, kids[1].id]
  );
  await db.query(
    `INSERT INTO pp_request_messages (request_id, sender, message, created_at)
     VALUES ($1, 'parent', 'Could you share the receipt for the last quarter fee? I need it for my records.', NOW() - INTERVAL '1 day')`,
    [r2.rows[0].id]
  );

  // ── Leaves ──────────────────────────────────────────────────
  await db.query(
    `INSERT INTO pp_leaves (parent_user_id, student_user_id, from_date, to_date, reason, status, school_note) VALUES
       ($1, $2, $3, $4, 'Family function out of town.', 'approved', 'Approved. Please collect the notes.'),
       ($1, $5, $6, $7, 'Doctor appointment.', 'pending', NULL)`,
    [parentId, kids[0].id, iso(addDays(today, -40)), iso(addDays(today, -38)),
     kids[1].id, iso(addDays(today, 5)), iso(addDays(today, 5))]
  );

  // ── Circulars (shown under Notices) ─────────────────────────
  await db.query(
    `INSERT INTO notifications (title, body, is_important, target_role) VALUES
       ('Winter vacation schedule', 'The school will remain closed from 26 December to 3 January. Classes resume on 4 January.', TRUE, 'student_plus'),
       ('Parent-Teacher Meeting', 'The meeting is next week at 10 am. Please meet the class teacher for the progress report.', FALSE, 'student_plus'),
       ('Annual Day rehearsal', 'Students taking part should stay back until 3:30 pm on rehearsal days.', FALSE, 'student_plus')`
  );

  console.log('\n  ✅ Student Plus demo data ready');
  console.log(`     Login: ${PARENT.email}  (or ${PARENT.phone})`);
  console.log(`     Password: ${PARENT.password}`);
  console.log(`     Children: ${kids.map((k) => `${k.name} (ID ${k.adm}, DOB ${k.dob})`).join(', ')}`);
  console.log(`     Attendance rows: ${marked}\n`);
}

main()
  .catch((err) => { console.error(`❌ ${err.message}`); process.exitCode = 1; })
  .finally(() => db.pool.end());
