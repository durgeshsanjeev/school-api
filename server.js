require('dotenv').config();
const express = require('express');
const cors = require('cors');
let compression;
try {
  compression = require('compression');
} catch (e) {
  console.log('Compression module not installed, skipping...');
}
const { connectDB, sequelize } = require('./src/config/database');
const apiRouter = require('./src/routes');
const { apiLimiter, loginLimiter } = require('./src/middleware/rateLimit');
const initAssociations = require('./src/models/associations');
const ensureStudentColumns = require('./src/scripts/ensureColumns');
// Ensure Setting model is loaded so sequelize.sync() creates the table
require('./src/models/Setting');
require('./src/models/BlockedIp');
require('./src/models/SmsApiKey');
require('./src/models/SmsGroup');
require('./src/models/SmsGroupMember');
require('./src/models/LeaveRequest');

const app = express();

// Basic Middleware
if (compression) {
  app.use(compression()); // Compress all HTTP responses to speed up API for mobile and web
}
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

app.use(cors({
  origin: '*',
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  credentials: true,
  optionsSuccessStatus: 204
}));

// Initialize Associations
initAssociations();

connectDB().then(async () => {
  try {
    // Warm up the connection pool to pre-establish the minimum connections
    try {
      console.log('Warming up connection pool...');
      const warmups = Array.from({ length: 5 }).map(() => sequelize.query('SELECT 1'));
      await Promise.all(warmups);
      console.log('Connection pool warmed up with 5 active connections.');
    } catch (e) {
      console.log('Warning: connection pool warmup failed:', e.message);
    }

    // Disable foreign key checks to handle circular dependencies during sync
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 0');

    try {
      const dbName = process.env.DB_NAME || 'school_testDB';
      const [results] = await sequelize.query(`
          SELECT CONSTRAINT_NAME
          FROM information_schema.KEY_COLUMN_USAGE
          WHERE TABLE_SCHEMA = '${dbName}'
          AND TABLE_NAME = 'notifications'
          AND COLUMN_NAME = 'user_id'
          AND REFERENCED_TABLE_NAME IS NOT NULL;
      `);
      for (let row of results) {
        try {
          await sequelize.query(`ALTER TABLE notifications DROP FOREIGN KEY ${row.CONSTRAINT_NAME};`);
          console.log(`Successfully dropped constraint ${row.CONSTRAINT_NAME}.`);
        } catch (e) { console.log(`Failed to drop ${row.CONSTRAINT_NAME}: `, e.message); }
      }
    } catch (e) { console.log('Error checking/dropping constraints:', e.message); }

    // Ensure critical columns exist before sync
    await ensureStudentColumns();
    // Fix for "Too many keys" error: Remove existing indexes on username before sync
    try {
      const [indexes] = await sequelize.query('SHOW INDEX FROM users');
      const usernameIndexes = indexes.filter(idx => idx.Column_name === 'username' && idx.Key_name !== 'PRIMARY');
      if (usernameIndexes.length > 0) {
        console.log(`Found ${usernameIndexes.length} indexes on username. Cleaning up...`);
        for (const idx of usernameIndexes) {
          try {
            await sequelize.query(`DROP INDEX \`${idx.Key_name}\` ON users`);
          } catch (e) { console.log('Index drop failed (might be already gone):', e.message); }
        }
      }
    } catch (err) {
      console.log('Index cleanup skipped:', err.message);
    }

    // Fix for "Too many keys" error on email
    try {
      const [emailIndexes] = await sequelize.query('SHOW INDEX FROM users');
      const targetEmailIndexes = emailIndexes.filter(idx => idx.Column_name === 'email' && idx.Key_name !== 'PRIMARY');
      if (targetEmailIndexes.length > 0) {
        console.log(`Found ${targetEmailIndexes.length} indexes on email. Cleaning up...`);
        for (const idx of targetEmailIndexes) {
          try {
            await sequelize.query(`DROP INDEX \`${idx.Key_name}\` ON users`);
          } catch (e) { console.log('Email index drop failed (might be already gone):', e.message); }
        }
      }
    } catch (err) {
      console.log('Email index cleanup skipped:', err.message);
    }

    // Fix for "Too many keys" error on phone
    try {
      const [phoneIndexes] = await sequelize.query('SHOW INDEX FROM users');
      const targetPhoneIndexes = phoneIndexes.filter(idx => idx.Column_name === 'phone' && idx.Key_name !== 'PRIMARY');
      if (targetPhoneIndexes.length > 0) {
        console.log(`Found ${targetPhoneIndexes.length} indexes on phone. Cleaning up...`);
        for (const idx of targetPhoneIndexes) {
          try {
            await sequelize.query(`DROP INDEX \`${idx.Key_name}\` ON users`);
          } catch (e) { console.log('Phone index drop failed:', e.message); }
        }
      }
    } catch (err) {
      console.log('Phone index cleanup skipped:', err.message);
    }

    // Safety check: Ensure parent_id column exists for Castes (Hierarchical Support)
    try {
      // 1. Add parent_id if missing
      await sequelize.query("ALTER TABLE castes ADD COLUMN parent_id INT NULL;").catch(() => { });

      // 2. Add Foreign Key if missing
      await sequelize.query("ALTER TABLE castes ADD CONSTRAINT fk_castes_parent FOREIGN KEY (parent_id) REFERENCES castes(id) ON DELETE SET NULL;").catch(() => { });

      // 3. Remove global unique constraint on name to allow duplicates in different branches
      try {
        // Find index name (usually 'name' or 'name_UNIQUE')
        const [indexes] = await sequelize.query("SHOW INDEX FROM castes WHERE Column_name = 'name' AND Non_unique = 0");
        for (const idx of indexes) {
          await sequelize.query(`DROP INDEX \`${idx.Key_name}\` ON castes`);
          console.log(`Dropped unique index ${idx.Key_name} on castes table.`);
        }
      } catch (err) {
        console.log('Note: Caste name unique index drop skipped:', err.message);
      }

      console.log('Processed hierarchical updates for castes table.');
    } catch (e) {
      console.log('Note: parent_id column addition check (castes):', e.message);
    }

    // Safety check: Ensure dress column exists for Houses (House Dress Support)
    try {
      await sequelize.query("ALTER TABLE houses ADD COLUMN dress VARCHAR(255) NULL;");
      console.log('Added dress column to houses table.');
    } catch (e) {
      if (e.original && (e.original.errno === 1060 || e.original.code === 'ER_DUP_FIELDNAME')) {
        // Already exists
      } else {
        console.log('Note: dress column addition check (houses):', e.message);
      }
    }

    // Fix for "Too many keys" error on blood_groups
    try {
      const [bgIndexes] = await sequelize.query('SHOW INDEX FROM blood_groups');
      const nameIndexes = bgIndexes.filter(idx => idx.Column_name === 'name' && idx.Key_name !== 'PRIMARY');
      if (nameIndexes.length > 0) {
        console.log(`Found ${nameIndexes.length} indexes on blood_groups name. Cleaning up...`);
        for (const idx of nameIndexes) {
          try {
            await sequelize.query(`DROP INDEX \`${idx.Key_name}\` ON blood_groups`);
          } catch (e) { console.log('BloodGroup index drop failed (might be already gone):', e.message); }
        }
      }
    } catch (err) {
      console.log('BloodGroup index cleanup skipped (table might not exist yet):', err.message);
    }

    // Safety check: Ensure deletedAt column exists for Students (Paranoid Mode)
    try {
      await sequelize.query("ALTER TABLE students ADD COLUMN deletedAt DATETIME NULL;");
      console.log('Added deletedAt column to students table.');
    } catch (e) {
      // Ignore duplicate column error
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: deletedAt column addition check (students):', e.message);
      }
    }

    // Safety check: Ensure sub_caste column exists for Students
    try {
      await sequelize.query("ALTER TABLE students ADD COLUMN sub_caste VARCHAR(255) NULL;");
      console.log('Added sub_caste column to students table.');
    } catch (e) {
      // Ignore duplicate column error
      if (e.original && (e.original.errno === 1060 || e.original.code === 'ER_DUP_FIELDNAME')) {
        // Already exists
      } else {
        console.log('Note: sub_caste column addition check (students):', e.message);
      }
    }

    // Safety check: Ensure deletedAt column exists for Users (Paranoid Mode)
    try {
      await sequelize.query("ALTER TABLE users ADD COLUMN deletedAt DATETIME NULL;");
      console.log('Added deletedAt column to users table.');
    } catch (e) {
      if (e.original && (e.original.errno !== 1060 && e.original.code !== 'ER_DUP_FIELDNAME')) {
        console.log('Note: deletedAt column addition check (users):', e.message);
      }
    }

    // Safety check: Ensure collected_by column exists for FeePayment
    try {
      await sequelize.query("ALTER TABLE fee_payments ADD COLUMN collected_by INTEGER NULL;");
      console.log('Added collected_by column to fee_payments table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: collected_by column addition check:', e.message);
      }
    }

    // Safety check: Ensure max_marks and min_marks columns exist for Exams
    try {
      await sequelize.query("ALTER TABLE exams ADD COLUMN max_marks VARCHAR(255) DEFAULT '100';");
      console.log('Added max_marks column to exams table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: max_marks column addition check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE exams ADD COLUMN min_marks VARCHAR(255) DEFAULT '0';");
      console.log('Added min_marks column to exams table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: min_marks column addition check:', e.message);
      }
    }

    // Safety check: Ensure session_id column exists for Exams
    try {
      await sequelize.query("ALTER TABLE exams ADD COLUMN session_id INTEGER NULL;");
      console.log('Added session_id column to exams table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: session_id column addition check (exams):', e.message);
      }
    }

    // Safety check: Ensure session_id column exists for ExamResults
    try {
      await sequelize.query("ALTER TABLE exam_results ADD COLUMN session_id INTEGER NULL;");
      console.log('Added session_id column to exam_results table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: session_id column addition check (exam_results):', e.message);
      }
    }

    // Safety check: Ensure show_in_report_card exists for SubjectAssignment
    try {
      await sequelize.query("ALTER TABLE subject_assignments ADD COLUMN show_in_report_card BOOLEAN DEFAULT true;");
      console.log('Added show_in_report_card column to subject_assignments table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: show_in_report_card column addition check:', e.message);
      }
    }

    // Safety check: Ensure report_card_template exists for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN report_card_template VARCHAR(255) DEFAULT 'Template 1';");
      console.log('Added report_card_template column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: report_card_template column addition check:', e.message);
      }
    }

    // Safety check: Ensure long_description exists for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN long_description TEXT NULL;");
      console.log('Added long_description column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: long_description column addition check:', e.message);
      }
    }

    // Safety check: Ensure district_id exists for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN district_id INT NULL;");
      console.log('Added district_id column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: district_id column addition check:', e.message);
      }
    }

    // Safety check: Ensure bypass_password exists for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN bypass_password VARCHAR(255) NULL;");
      console.log('Added bypass_password column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: bypass_password column addition check:', e.message);
      }
    }

    // Safety check: Ensure bypass_password_expiry exists for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN bypass_password_expiry DATETIME NULL;");
      console.log('Added bypass_password_expiry column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: bypass_password_expiry column addition check:', e.message);
      }
    }

    // Safety check: Ensure district_id exists and city_id is nullable for Pincodes
    try {
      await sequelize.query("ALTER TABLE pincodes ADD COLUMN district_id INT NULL;");
      console.log('Added district_id column to pincodes table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: district_id column addition check (pincodes):', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE pincodes MODIFY COLUMN city_id INT NULL;");
      console.log('Ensured city_id is nullable in pincodes table.');
    } catch (e) {
      console.log('Note: city_id nullability check (pincodes):', e.message);
    }

    // Safety check: Ensure district exists for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN district VARCHAR(255) NULL;");
      console.log('Added district column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: district column addition check:', e.message);
      }
    }

    // Safety check: Ensure transport_route_id exists for Students
    try {
      await sequelize.query("ALTER TABLE students ADD COLUMN transport_route_id INT NULL;");
      console.log('Added transport_route_id column to students table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: transport_route_id column addition check:', e.message);
      }
    }

    // Safety check: Ensure transport_stop_id exists for Students
    try {
      await sequelize.query("ALTER TABLE students ADD COLUMN transport_stop_id INT NULL;");
      console.log('Added transport_stop_id column to students table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: transport_stop_id column addition check:', e.message);
      }
    }

    // Safety check: Ensure monthly_fee exists for TransportRoutes
    try {
      await sequelize.query("ALTER TABLE transport_routes ADD COLUMN monthly_fee DECIMAL(10, 2) DEFAULT 0.00;");
      console.log('Added monthly_fee column to transport_routes table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: monthly_fee column addition check:', e.message);
      }
    }

    // Safety check: Ensure student_limit and staff_limit exist for Schools
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN student_limit INTEGER NULL;");
      console.log('Added student_limit column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: student_limit column addition check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN staff_limit INTEGER NULL;");
      console.log('Added staff_limit column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: staff_limit column addition check:', e.message);
      }
    }

    // Safety checks for wallet and credits columns
    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN wallet_balance DECIMAL(10, 2) DEFAULT 0.00;");
      console.log('Added wallet_balance column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: wallet_balance column check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN sms_credits INTEGER DEFAULT 0;");
      console.log('Added sms_credits column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: sms_credits column check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN calling_balance DECIMAL(10, 2) DEFAULT 0.00;");
      console.log('Added calling_balance column to schools table as DECIMAL.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: calling_balance column check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE schools MODIFY COLUMN calling_balance DECIMAL(10, 2) DEFAULT 0.00;");
      console.log('Modified calling_balance column in schools table to DECIMAL.');
    } catch (e) {
      console.log('Note: calling_balance column decimal modification check:', e.message);
    }

    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN whatsapp_credits INTEGER DEFAULT 0;");
      console.log('Added whatsapp_credits column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: whatsapp_credits column check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN wallet_expiry DATE NULL;");
      console.log('Added wallet_expiry column to schools table.');
    } catch (e) {
      if (e.original && e.original.errno !== 1060) {
        console.log('Note: wallet_expiry column check:', e.message);
      }
    }

    try {
      await sequelize.query("ALTER TABLE schools ADD COLUMN custom_domain VARCHAR(255) NULL UNIQUE;");
      console.log('Added custom_domain column to schools table.');
    } catch (e) {
      if (e.original && (e.original.errno === 1060 || e.original.code === 'ER_DUP_FIELDNAME')) {
        // Already exists
      } else {
        console.log('Note: custom_domain column check:', e.message);
      }
    }

    try {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS vehicle_types (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL UNIQUE,
          status ENUM('active', 'inactive') DEFAULT 'active',
          createdAt DATETIME NOT NULL,
          updatedAt DATETIME NOT NULL
        ) ENGINE=InnoDB;
      `);
      console.log('Verified vehicle_types table exists.');
    } catch (e) {
      console.error('Error creating vehicle_types table:', e.message);
    }

    try {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS settings (
          id INT AUTO_INCREMENT PRIMARY KEY,
          scope ENUM('global', 'school') DEFAULT 'global',
          school_id INT NULL,
          \`key\` VARCHAR(120) NOT NULL,
          value LONGTEXT NULL,
          createdAt DATETIME NOT NULL,
          updatedAt DATETIME NOT NULL,
          UNIQUE KEY unique_scope_school_key (scope, school_id, \`key\`)
        ) ENGINE=InnoDB;
      `);
      console.log('Verified settings table exists.');
    } catch (e) {
      console.error('Error creating settings table:', e.message);
    }

    // Manually create SMS-related tables
    try {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS sms_api_keys (
          id INT AUTO_INCREMENT PRIMARY KEY,
          apiKey VARCHAR(255) NOT NULL UNIQUE,
          ip VARCHAR(255) NOT NULL DEFAULT '*',
          created_at DATETIME NOT NULL,
          updated_at DATETIME NOT NULL
        ) ENGINE=InnoDB;
      `);
      console.log('Verified sms_api_keys table exists.');
    } catch (e) {
      console.error('Error creating sms_api_keys table:', e.message);
    }

    try {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS sms_groups (
          id INT AUTO_INCREMENT PRIMARY KEY,
          name VARCHAR(255) NOT NULL UNIQUE,
          description VARCHAR(255) NULL,
          created_at DATETIME NOT NULL,
          updated_at DATETIME NOT NULL
        ) ENGINE=InnoDB;
      `);
      console.log('Verified sms_groups table exists.');
    } catch (e) {
      console.error('Error creating sms_groups table:', e.message);
    }

    try {
      await sequelize.query(`
        CREATE TABLE IF NOT EXISTS sms_group_members (
          id INT AUTO_INCREMENT PRIMARY KEY,
          group_id INT NOT NULL,
          name VARCHAR(255) NULL,
          mobile VARCHAR(50) NOT NULL,
          created_at DATETIME NOT NULL,
          updated_at DATETIME NOT NULL,
          FOREIGN KEY (group_id) REFERENCES sms_groups(id) ON DELETE CASCADE
        ) ENGINE=InnoDB;
      `);
      console.log('Verified sms_group_members table exists.');
    } catch (e) {
      console.error('Error creating sms_group_members table:', e.message);
    }

    await sequelize.sync({ alter: true });
    await sequelize.query('SET FOREIGN_KEY_CHECKS = 1');
    console.log('Database synced (altered)');
  } catch (error) {
    console.error('Initial Table Sync Error:', error);
  }
});

// Debug endpoint to check schema (optional - can be removed in production)
// app.get('/check-users-schema', async (req, res) => {
//   try {
//     const schema = await sequelize.query(
//       'DESCRIBE users',
//       { type: sequelize.QueryTypes.SELECT }
//     );

//     const roleColumn = schema.find(col => col.Field === 'role');

//     res.json({ schema, roleColumn });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// });

// // Debug endpoint for staff10 students issue
// app.get('/debug-staff10-students', async (req, res) => {
//   try {
//     // Get staff10 details
//     const [staff10] = await sequelize.query(
//       'SELECT id, username, role, school_id FROM users WHERE username = ?',
//       { replacements: ['staff10'], type: sequelize.QueryTypes.SELECT }
//     );

//     if (!staff10) {
//       return res.json({ error: 'staff10 not found' });
//     }

//     // Get students for staff10's school_id
//     const students = await sequelize.query(
//       'SELECT id, name, username, admission_no, school_id FROM students WHERE school_id = ?',
//       { replacements: [staff10.school_id], type: sequelize.QueryTypes.SELECT }
//     );

//     // Get all students
//     const allStudents = await sequelize.query(
//       'SELECT id, name, username, admission_no, school_id FROM students',
//       { type: sequelize.QueryTypes.SELECT }
//     );

//     // Get student count by school_id
//     const counts = await sequelize.query(
//       'SELECT school_id, COUNT(*) as count FROM students GROUP BY school_id',
//       { type: sequelize.QueryTypes.SELECT }
//     );

//     res.json({
//       staff10_user: staff10,
//       students_for_staff10_school: students,
//       students_for_staff10_school_count: students.length,
//       all_students_count: allStudents.length,
//       all_students: allStudents,
//       student_counts_by_school: counts
//     });
//   } catch (error) {
//     res.status(500).json({ error: error.message });
//   }
// });

// // Comprehensive diagnostic and fix for staff1
// app.get('/diagnose-staff1', async (req, res) => {
//   try {
//     const bcrypt = require('bcryptjs');

//     // Check staff1
//     const [staff1] = await sequelize.query(
//       'SELECT id, username, role, school_id FROM users WHERE username = ?',
//       { replacements: ['staff1'], type: sequelize.QueryTypes.SELECT }
//     );

//     if (!staff1) {
//       return res.json({ error: 'staff1 not found in database' });
//     }

//     // Check students for this school
//     const students = await sequelize.query(
//       'SELECT id, name, admission_no, school_id FROM students WHERE school_id = ?',
//       { replacements: [staff1.school_id], type: sequelize.QueryTypes.SELECT }
//     );

//     // Check all students
//     const allStudents = await sequelize.query(
//       'SELECT id, name, admission_no, school_id FROM students',
//       { type: sequelize.QueryTypes.SELECT }
//     );

//     const diagnosis = {
//       staff1_current_state: staff1,
//       issue: staff1.role ? null : '⚠️ staff1 has NO ROLE - This causes 403 Unauthorized',
//       students_for_staff1_school: students.length,
//       all_students_in_db: allStudents.length,
//       solution: staff1.role ? 'Role is set correctly' : 'Need to set role to "staff"'
//     };

//     // // Auto-fix if role is missing
//     // if (!staff1.role || staff1.role === '') {
//     //   const hashedPassword = await bcrypt.hash('staff10', 10);

//     //   await sequelize.query(
//     //     'UPDATE users SET role = ?, password = ? WHERE username = ?',
//     //     { replacements: ['staff', hashedPassword, 'staff1'] }
//     //   );

//     //   const [updated] = await sequelize.query(
//     //     'SELECT id, username, role, school_id FROM users WHERE username = ?',
//     //     { replacements: ['staff1'], type: sequelize.QueryTypes.SELECT }
//     //   );

//     //   return res.json({
//     //     diagnosis,
//     //     auto_fix_applied: true,
//     //     staff1_updated: updated,
//     //     message: '✅ Fixed! staff1 role set to "staff" and password reset to "staff10"',
//     //     next_steps: [
//     //       '1. Log out from the web app',
//     //       '2. Log in with username: staff1, password: staff10',
//     //       '3. Navigate to students page',
//     //       '4. Students should now appear'
//     //     ],
//     //     students_preview: students.slice(0, 5)
//     //   });
//     // }

//     res.json({
//       diagnosis,
//       staff1_is_ok: true,
//       students_for_this_school: students,
//       message: 'staff1 role is set correctly. If students still not showing, check browser console for errors.'
//     });

//   } catch (error) {
//     res.status(500).json({ error: error.message, stack: error.stack });
//   }
// Emergency fix for staff11
app.get('/fix-staff11', async (req, res) => {
  try {
    const bcrypt = require('bcryptjs');
    const hashedPassword = await bcrypt.hash('staff11', 10);

    // Check if user exists
    const [user] = await sequelize.query('SELECT * FROM users WHERE username = "staff11"', { type: sequelize.QueryTypes.SELECT });

    if (!user) {
      return res.status(404).json({ message: 'User staff11 not found' });
    }

    // Update role and password
    await sequelize.query(
      'UPDATE users SET role = "staff", password = ? WHERE username = "staff11"',
      { replacements: [hashedPassword] }
    );

    res.json({ message: 'staff11 fixed successfully. Role set to "staff", password set to "staff11".' });

  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emergency schema fix
app.get('/fix-classes-column', async (req, res) => {
  try {
    const [results] = await sequelize.query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'classes' AND COLUMN_NAME = 'class_teacher_id' AND TABLE_SCHEMA = '" + process.env.DB_NAME + "';");

    if (results.length === 0) {
      await sequelize.query("ALTER TABLE classes ADD COLUMN class_teacher_id INT NULL;");
      res.json({ message: 'Column class_teacher_id added successfully.' });
    } else {
      res.json({ message: 'Column class_teacher_id already exists.' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-schools-limit', async (req, res) => {
  try {
    await sequelize.query("ALTER TABLE schools ADD COLUMN student_limit INTEGER NULL;").catch(e => console.log(e.message));
    await sequelize.query("ALTER TABLE schools ADD COLUMN staff_limit INTEGER NULL;").catch(e => console.log(e.message));
    res.json({ message: 'Columns added' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emergency fix for attendance table
app.get('/fix-attendance-table', async (req, res) => {
  try {
    const Attendance = require('./src/models/Attendance');
    await Attendance.sync({ alter: true });
    res.json({ message: 'Attendance table synced successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emergency fix for transport tables
app.get('/fix-transport-tables', async (req, res) => {
  try {
    const TransportVehicle = require('./src/models/TransportVehicle');
    const TransportRoute = require('./src/models/TransportRoute');
    await TransportVehicle.sync({ alter: true });
    await TransportRoute.sync({ alter: true });
    res.json({ message: 'Transport tables synced successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emergency fix for driver role
app.get('/fix-driver-role', async (req, res) => {
  try {
    // Modify ENUM directly if needed, but sync usually handles it.
    // However, for ENUMs in MySQL, sequelize sync calls often miss updates or fail if data exists.
    // So we forcibly update the column definition.
    await sequelize.query("ALTER TABLE users MODIFY COLUMN role ENUM('owner', 'super_admin', 'school_admin', 'staff', 'teacher', 'driver') NOT NULL DEFAULT 'school_admin';");

    // Sync User model to be safe
    const User = require('./src/models/User');
    await User.sync({ alter: true });

    // Sync TransportVehicle to add driver_user_id
    const TransportVehicle = require('./src/models/TransportVehicle');
    await TransportVehicle.sync({ alter: true });

    res.json({ message: 'Driver role added and TransportVehicle synced.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emergency fix for missing transport columns
app.get('/fix-transport-columns', async (req, res) => {
  try {
    const messages = [];

    // 1. Fix driver_user_id
    const [results] = await sequelize.query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'transport_vehicles' AND COLUMN_NAME = 'driver_user_id' AND TABLE_SCHEMA = '" + process.env.DB_NAME + "';");

    if (results.length === 0) {
      await sequelize.query("ALTER TABLE transport_vehicles ADD COLUMN driver_user_id INTEGER NULL;");
      messages.push('Column driver_user_id added.');
    } else {
      messages.push('Column driver_user_id already exists.');
    }

    // 2. Fix vehicle_no
    const [results2] = await sequelize.query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'transport_vehicles' AND COLUMN_NAME = 'vehicle_no' AND TABLE_SCHEMA = '" + process.env.DB_NAME + "';");

    if (results2.length === 0) {
      await sequelize.query("ALTER TABLE transport_vehicles ADD COLUMN vehicle_no VARCHAR(255) NULL;");
      messages.push('Column vehicle_no added.');
    } else {
      messages.push('Column vehicle_no already exists.');
    }

    // 3. Fix transport_routes columns
    const columnsToFix = [
      { name: 'pickup_point', type: 'VARCHAR(255) NULL' },
      { name: 'drop_point', type: 'VARCHAR(255) NULL' },
      { name: 'trip_status', type: 'VARCHAR(10) NULL DEFAULT "idle"' },
      { name: 'trip_type', type: 'VARCHAR(10) NULL' },
      { name: 'trip_started_at', type: 'DATETIME NULL' }
    ];

    for (const col of columnsToFix) {
      const [colCheck] = await sequelize.query(`SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'transport_routes' AND COLUMN_NAME = '${col.name}' AND TABLE_SCHEMA = '${process.env.DB_NAME}';`);
      if (colCheck.length === 0) {
        await sequelize.query(`ALTER TABLE transport_routes ADD COLUMN ${col.name} ${col.type};`);
        messages.push(`Column ${col.name} added to transport_routes.`);
      } else {
        messages.push(`Column ${col.name} already exists in transport_routes.`);
      }
    }

    res.json({ messages });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

// Emergency fix for notifications table
app.get('/fix-notifications-table', async (req, res) => {
  try {
    const Notification = require('./src/models/Notification');
    await Notification.sync({ alter: true });
    res.json({ message: 'Notifications table synced successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-sibling-discount-table', async (req, res) => {
  try {
    const SiblingDiscount = require('./src/models/SiblingDiscount');
    await SiblingDiscount.sync({ alter: true });
    res.json({ message: 'SiblingDiscount table synced successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-fee-discount-table', async (req, res) => {
  try {
    const FeeDiscount = require('./src/models/FeeDiscount');
    await FeeDiscount.sync({ alter: true });
    res.json({ message: 'FeeDiscount table synced successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-device-tokens-table', async (req, res) => {
  try {
    const DeviceToken = require('./src/models/DeviceToken');
    await DeviceToken.sync({ alter: true });
    res.json({ message: 'Device tokens table synced successfully.' });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-castes-table', async (req, res) => {
  try {
    const [results] = await sequelize.query("SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS WHERE TABLE_NAME = 'castes' AND COLUMN_NAME = 'parent_id' AND TABLE_SCHEMA = '" + process.env.DB_NAME + "';");

    if (results.length === 0) {
      await sequelize.query("ALTER TABLE castes ADD COLUMN parent_id INT NULL;");
      await sequelize.query("ALTER TABLE castes ADD CONSTRAINT fk_castes_parent FOREIGN KEY (parent_id) REFERENCES castes(id) ON DELETE SET NULL;");
      res.json({ message: 'Column parent_id and foreign key added successfully.' });
    } else {
      res.json({ message: 'Column parent_id already exists.' });
    }
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-settings-table', async (req, res) => {
  try {
    const Setting = require('./src/models/Setting');
    await Setting.sync({ force: false, alter: true });
    res.json({ message: 'Settings table created/synced successfully.' });
  } catch (error) {
    console.error('Fix settings table error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-vehicle-type-table', async (req, res) => {
  try {
    // 1. Try direct SQL first for maximum reliability
    await sequelize.query(`
      CREATE TABLE IF NOT EXISTS vehicle_types (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(255) NOT NULL UNIQUE,
        status ENUM('active', 'inactive') DEFAULT 'active',
        createdAt DATETIME NOT NULL,
        updatedAt DATETIME NOT NULL
      ) ENGINE=InnoDB;
    `);

    // 2. Then sync the model
    const VehicleType = require('./src/models/VehicleType');
    await VehicleType.sync({ alter: true });

    res.json({ message: 'VehicleType table created and synced successfully.' });
  } catch (error) {
    console.error('Fix table error:', error);
    res.status(500).json({ error: error.message });
  }
});

app.get('/fix-certificates-table', async (req, res) => {
  try {
    const Certificate = require('./src/models/Certificate');
    await Certificate.sync({ alter: true });

    // Check fields of certificates table
    const [columns] = await sequelize.query("SHOW COLUMNS FROM certificates;");
    res.json({
      message: 'Certificates table synced successfully.',
      columns: columns
    });
  } catch (error) {
    console.error('Fix certificates table error:', error);
    res.status(500).json({ error: error.message });
  }
});




const mediaRoutes = require('./src/routes/mediaRoutes');
const path = require('path');

// ...

app.use('/uploads', express.static(path.join(__dirname, 'upload')));
app.use('/api/media', apiLimiter, mediaRoutes);
app.use('/api', apiLimiter, apiRouter);


// 404 Handler - Ensure JSON response for API routes
app.use((req, res) => {
  res.status(404).json({ message: `Route not found: ${req.method} ${req.url}` });
});

// Global Error Handler
app.use((err, req, res, next) => {
  console.error('Unhandled Error:', err);
  res.status(500).json({
    message: 'Internal Server Error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined
  });
});

const PORT = process.env.PORT || 5000;
// Listen on '::' for dual-stack (IPv4 + IPv6) so 'localhost' (::1) always hits this server
app.listen(PORT, '::', () => {
  console.log(`Server running on port ${PORT} (IPv4 + IPv6 dual-stack)`);
});
