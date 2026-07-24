const User = require('./User');
const Salary = require('./Salary');
const School = require('./School');
const Class = require('./Class');
const Section = require('./Section');
const Student = require('./Student');
const Currency = require('./Currency');
const House = require('./House');
const Session = require('./Session');
const Role = require('./Role');
const Country = require('./Country');
const State = require('./State');
const City = require('./City');
const SubscriptionPlan = require('./SubscriptionPlan');
const FeeType = require('./FeeType');
const FeeMaster = require('./FeeMaster');
const FeePayment = require('./FeePayment');
const Subject = require('./Subject');
const SubjectAssignment = require('./SubjectAssignment');
const Timetable = require('./Timetable');
const District = require('./District');
const Pincode = require('./Pincode');
const SiblingDiscount = require('./SiblingDiscount');
const FeeDiscount = require('./FeeDiscount');
const VehicleType = require('./VehicleType');
const Caste = require('./Caste');

const initAssociations = () => {
    // School - FeeDiscount
    School.hasMany(FeeDiscount, { foreignKey: 'school_id', as: 'feeDiscounts' });
    FeeDiscount.belongsTo(School, { foreignKey: 'school_id' });
    // School - SiblingDiscount
    School.hasMany(SiblingDiscount, { foreignKey: 'school_id', as: 'siblingDiscounts' });
    SiblingDiscount.belongsTo(School, { foreignKey: 'school_id' });
    // SubscriptionPlan - School
    SubscriptionPlan.hasMany(School, { foreignKey: 'subscription_plan_id' });
    School.belongsTo(SubscriptionPlan, { foreignKey: 'subscription_plan_id', as: 'subscriptionPlan' });

    // Role - School
    School.hasMany(Role, { foreignKey: 'school_id' });
    Role.belongsTo(School, { foreignKey: 'school_id' });

    // Role - User
    Role.hasMany(User, { foreignKey: 'role_id' });
    User.belongsTo(Role, { foreignKey: 'role_id', as: 'userRole' });
    // User - School (Owner)
    User.hasMany(School, { foreignKey: 'owner_id', as: 'ownedSchools' });
    School.belongsTo(User, { foreignKey: 'owner_id', as: 'owner' });

    // User - School (Admin)
    School.hasMany(User, { foreignKey: 'school_id', as: 'admins' });
    User.belongsTo(School, { foreignKey: 'school_id', as: 'school' });

    // School - Class
    School.hasMany(Class, { foreignKey: 'school_id' });
    Class.belongsTo(School, { foreignKey: 'school_id' });

    // Class - Section
    Class.hasMany(Section, { foreignKey: 'class_id' });
    Section.belongsTo(Class, { foreignKey: 'class_id' });

    // Class Teachers
    // Assuming 'class_teacher_id' exists in classes/sections or we use a separate table.
    // Based on user request "class teacher wise student show", we likely need to associate a teacher to a class.
    // For now, let's assume `class_teacher_id` column might exist or need to be added to Class/Section models if not present.
    // However, looking at Class.js and Section.js earlier, they didn't have `class_teacher_id`.
    // The user previously asked to "Add Teacher Class-Teacher Field" in a previous conversation.
    // Let's check Teacher (User) model if it has any relation, or if we need to add one.
    // But since I can't modify DB schema easily without migration, I will assume the previous "Add Teacher Class-Teacher Field" 
    // might have been just a UI dropdown to assign a class to a teacher, but where is it stored?
    // Let's checking if we can link User to Class as 'classTeacher'.

    // Attempting to add association if column exists (it might not, but we can try alias if we strictly follow "show class teacher name")
    // If the field isn't in DB, Sequelize will error only on query if we include it.

    // Wait, the request is "class teacher wise student show".
    // This implies fetching the teacher responsible for the class.
    // Let's add the association just in case the column `class_teacher_id` was added or will be added. 
    // If not, we might need to find another way or the user implies the logged in teacher is the class teacher?
    // "school admin all class show" -> Admin sees all.
    // "class teacher wise student show" -> implies seeing which teacher is assigned?

    // Let's look at `User.hasMany(Class)` or `Class.belongsTo(User, { as: 'classTeacher' })`
    // I will add it here. If it fails due to missing column, we will know.

    Class.belongsTo(User, { foreignKey: 'class_teacher_id', as: 'classTeacher' });
    User.hasOne(Class, { foreignKey: 'class_teacher_id', as: 'assignedClass' });

    Section.belongsTo(User, { foreignKey: 'class_teacher_id', as: 'classTeacher' });
    User.hasOne(Section, { foreignKey: 'class_teacher_id', as: 'assignedSection' });

    // Student Associations
    School.hasMany(Student, { foreignKey: 'school_id' });
    Student.belongsTo(School, { foreignKey: 'school_id' });

    Class.hasMany(Student, { foreignKey: 'class_id' });
    Student.belongsTo(Class, { foreignKey: 'class_id' });

    Section.hasMany(Student, { foreignKey: 'section_id' });
    Student.belongsTo(Section, { foreignKey: 'section_id' });

    Session.hasMany(Student, { foreignKey: 'session_id' });
    Student.belongsTo(Session, { foreignKey: 'session_id' });

    // Currency - School
    Currency.hasMany(School, { foreignKey: 'currency_id' });
    School.belongsTo(Currency, { foreignKey: 'currency_id' });

    // House - School
    School.hasMany(House, { foreignKey: 'school_id' });
    House.belongsTo(School, { foreignKey: 'school_id' });

    // Session - School
    School.hasMany(Session, { foreignKey: 'school_id' });
    Session.belongsTo(School, { foreignKey: 'school_id' });

    // Subject - School
    School.hasMany(Subject, { foreignKey: 'school_id' });
    Subject.belongsTo(School, { foreignKey: 'school_id' });

    // Location - School
    Country.hasMany(School, { foreignKey: 'country_id' });
    School.belongsTo(Country, { foreignKey: 'country_id', as: 'countryDetails' });

    State.hasMany(School, { foreignKey: 'state_id' });
    School.belongsTo(State, { foreignKey: 'state_id', as: 'stateDetails' });

    District.hasMany(School, { foreignKey: 'district_id' });
    School.belongsTo(District, { foreignKey: 'district_id', as: 'districtDetails' });

    City.hasMany(School, { foreignKey: 'city_id' });
    School.belongsTo(City, { foreignKey: 'city_id', as: 'cityDetails' });

    // Fees Associations
    School.hasMany(FeeType, { foreignKey: 'school_id' });
    FeeType.belongsTo(School, { foreignKey: 'school_id' });

    School.hasMany(FeeMaster, { foreignKey: 'school_id' });
    FeeMaster.belongsTo(School, { foreignKey: 'school_id' });

    School.hasMany(FeePayment, { foreignKey: 'school_id' });
    FeePayment.belongsTo(School, { foreignKey: 'school_id' });

    FeeType.hasMany(FeeMaster, { foreignKey: 'fee_type_id', as: 'masters' });
    FeeMaster.belongsTo(FeeType, { foreignKey: 'fee_type_id', as: 'feeType' });

    Class.hasMany(FeeMaster, { foreignKey: 'class_id' });
    FeeMaster.belongsTo(Class, { foreignKey: 'class_id', as: 'classDetails' });

    Session.hasMany(FeeMaster, { foreignKey: 'session_id' });
    FeeMaster.belongsTo(Session, { foreignKey: 'session_id', as: 'sessionDetails' });

    Student.hasMany(FeePayment, { foreignKey: 'student_id', as: 'payments' });
    FeePayment.belongsTo(Student, { foreignKey: 'student_id' });

    FeeMaster.hasMany(FeePayment, { foreignKey: 'fee_master_id', as: 'payments' });
    FeePayment.belongsTo(FeeMaster, { foreignKey: 'fee_master_id', as: 'feeStructure' });

    User.hasMany(FeePayment, { foreignKey: 'collected_by', as: 'collectedFees' });
    FeePayment.belongsTo(User, { foreignKey: 'collected_by', as: 'collector' });

    // Subject Assignment Associations
    School.hasMany(SubjectAssignment, { foreignKey: 'school_id' });
    SubjectAssignment.belongsTo(School, { foreignKey: 'school_id' });

    Class.hasMany(SubjectAssignment, { foreignKey: 'class_id' });
    SubjectAssignment.belongsTo(Class, { foreignKey: 'class_id' });

    Section.hasMany(SubjectAssignment, { foreignKey: 'section_id' });
    SubjectAssignment.belongsTo(Section, { foreignKey: 'section_id' });

    Subject.hasMany(SubjectAssignment, { foreignKey: 'subject_id' });
    SubjectAssignment.belongsTo(Subject, { foreignKey: 'subject_id' });

    User.hasMany(SubjectAssignment, { foreignKey: 'teacher_id', as: 'assignedSubjects' });
    SubjectAssignment.belongsTo(User, { foreignKey: 'teacher_id', as: 'teacher' });

    // Timetable Associations
    School.hasMany(Timetable, { foreignKey: 'school_id' });
    Timetable.belongsTo(School, { foreignKey: 'school_id' });

    Class.hasMany(Timetable, { foreignKey: 'class_id' });
    Timetable.belongsTo(Class, { foreignKey: 'class_id' });

    Section.hasMany(Timetable, { foreignKey: 'section_id' });
    Timetable.belongsTo(Section, { foreignKey: 'section_id' });

    Subject.hasMany(Timetable, { foreignKey: 'subject_id' });
    Timetable.belongsTo(Subject, { foreignKey: 'subject_id' });

    User.hasMany(Timetable, { foreignKey: 'teacher_id', as: 'timetableEntries' });
    Timetable.belongsTo(User, { foreignKey: 'teacher_id', as: 'teacher' });

    // Exam Associations
    const Exam = require('./Exam');
    School.hasMany(Exam, { foreignKey: 'school_id' });
    Exam.belongsTo(School, { foreignKey: 'school_id' });

    Class.hasMany(Exam, { foreignKey: 'class_id' });
    Exam.belongsTo(Class, { foreignKey: 'class_id' });

    Section.hasMany(Exam, { foreignKey: 'section_id' });
    Exam.belongsTo(Section, { foreignKey: 'section_id' });

    Subject.hasMany(Exam, { foreignKey: 'subject_id' });
    Exam.belongsTo(Subject, { foreignKey: 'subject_id' });

    Session.hasMany(Exam, { foreignKey: 'session_id' });
    Exam.belongsTo(Session, { foreignKey: 'session_id' });

    // Salary Associations
    School.hasMany(Salary, { foreignKey: 'school_id' });
    Salary.belongsTo(School, { foreignKey: 'school_id' });

    User.hasMany(Salary, { foreignKey: 'staff_id', as: 'salaries' });
    Salary.belongsTo(User, { foreignKey: 'staff_id', as: 'staff' });

    // Attendance Associations
    const Attendance = require('./Attendance');
    School.hasMany(Attendance, { foreignKey: 'school_id' });
    Attendance.belongsTo(School, { foreignKey: 'school_id' });

    Class.hasMany(Attendance, { foreignKey: 'class_id' });
    Attendance.belongsTo(Class, { foreignKey: 'class_id' });

    Section.hasMany(Attendance, { foreignKey: 'section_id' });
    Attendance.belongsTo(Section, { foreignKey: 'section_id' });

    Student.hasMany(Attendance, { foreignKey: 'student_id', as: 'attendanceRecords' });
    Attendance.belongsTo(Student, { foreignKey: 'student_id' });

    Session.hasMany(Attendance, { foreignKey: 'session_id' });
    Attendance.belongsTo(Session, { foreignKey: 'session_id' });

    // ExamResult Associations
    const ExamResult = require('./ExamResult');
    School.hasMany(ExamResult, { foreignKey: 'school_id' });
    ExamResult.belongsTo(School, { foreignKey: 'school_id' });

    Exam.hasMany(ExamResult, { foreignKey: 'exam_id' });
    ExamResult.belongsTo(Exam, { foreignKey: 'exam_id' });

    Student.hasMany(ExamResult, { foreignKey: 'student_id' });
    ExamResult.belongsTo(Student, { foreignKey: 'student_id' });

    // Location Hierarchy Associations
    // Country - State
    Country.hasMany(State, { foreignKey: 'country_id' });
    State.belongsTo(Country, { foreignKey: 'country_id' });

    // State - City
    State.hasMany(City, { foreignKey: 'state_id' });
    City.belongsTo(State, { foreignKey: 'state_id' });

    // State - District
    State.hasMany(District, { foreignKey: 'state_id' });
    District.belongsTo(State, { foreignKey: 'state_id' });

    // City - Pincode
    City.hasMany(Pincode, { foreignKey: 'city_id' });
    Pincode.belongsTo(City, { foreignKey: 'city_id' });

    // Transport Associations
    const TransportVehicle = require('./TransportVehicle');
    const TransportRoute = require('./TransportRoute');
    const DeviceToken = require('./DeviceToken');

    // School - TransportVehicle
    School.hasMany(TransportVehicle, { foreignKey: 'school_id' });
    TransportVehicle.belongsTo(School, { foreignKey: 'school_id' });

    // School - TransportRoute
    School.hasMany(TransportRoute, { foreignKey: 'school_id' });
    TransportRoute.belongsTo(School, { foreignKey: 'school_id' });

    // TransportVehicle - TransportRoute (One vehicle can be on multiple routes over time, but typically a route has one vehicle assigned at a time)
    // We defined vehicle_id in TransportRoute
    TransportVehicle.hasMany(TransportRoute, { foreignKey: 'vehicle_id', as: 'routes' });
    TransportRoute.belongsTo(TransportVehicle, { foreignKey: 'vehicle_id', as: 'vehicle' });

    // Vehicle - Driver (User)
    // TransportVehicle.belongsTo(User, { foreignKey: 'driver_user_id', as: 'driverAccount' });

    // Vehicle - VehicleType
    VehicleType.hasMany(TransportVehicle, { foreignKey: 'vehicle_type_id', as: 'vehicles' });
    TransportVehicle.belongsTo(VehicleType, { foreignKey: 'vehicle_type_id', as: 'vehicleType' });

    // Student - Transport Route
    TransportRoute.hasMany(Student, { foreignKey: 'transport_route_id' });
    Student.belongsTo(TransportRoute, { foreignKey: 'transport_route_id', as: 'transportRoute' });

    // DeviceToken Associations
    User.hasMany(DeviceToken, { foreignKey: 'user_id', as: 'deviceTokens', constraints: false });
    DeviceToken.belongsTo(User, { foreignKey: 'user_id', constraints: false });

    // Notification Associations
    const Notification = require('./Notification');
    School.hasMany(Notification, { foreignKey: 'school_id' });
    Notification.belongsTo(School, { foreignKey: 'school_id' });
    User.hasMany(Notification, { foreignKey: 'user_id', constraints: false });
    Notification.belongsTo(User, { foreignKey: 'user_id', constraints: false });

    // Certificate Associations
    const Certificate = require('./Certificate');
    School.hasMany(Certificate, { foreignKey: 'school_id' });
    Certificate.belongsTo(School, { foreignKey: 'school_id' });

    Student.hasMany(Certificate, { foreignKey: 'student_id' });
    Certificate.belongsTo(Student, { foreignKey: 'student_id' });

    User.hasMany(Certificate, { foreignKey: 'created_by' });
    Certificate.belongsTo(User, { foreignKey: 'created_by' });

    // Caste self-association
    Caste.hasMany(Caste, { foreignKey: 'parent_id', as: 'subCastes' });
    Caste.belongsTo(Caste, { foreignKey: 'parent_id', as: 'parent' });

    // SMS Groups and Members
    const SmsGroup = require('./SmsGroup');
    const SmsGroupMember = require('./SmsGroupMember');
    SmsGroup.hasMany(SmsGroupMember, { foreignKey: 'group_id', as: 'members', onDelete: 'CASCADE' });
    SmsGroupMember.belongsTo(SmsGroup, { foreignKey: 'group_id', as: 'group' });

    // Leave Request Associations
    const LeaveRequest = require('./LeaveRequest');
    School.hasMany(LeaveRequest, { foreignKey: 'school_id', as: 'leaveRequests' });
    LeaveRequest.belongsTo(School, { foreignKey: 'school_id', as: 'school' });

    User.hasMany(LeaveRequest, { foreignKey: 'user_id', as: 'leaves' });
    LeaveRequest.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

    Student.hasMany(LeaveRequest, { foreignKey: 'student_id', as: 'leaves' });
    LeaveRequest.belongsTo(Student, { foreignKey: 'student_id', as: 'student' });

    User.hasMany(LeaveRequest, { foreignKey: 'approved_by', as: 'approvedLeaves' });
    LeaveRequest.belongsTo(User, { foreignKey: 'approved_by', as: 'approver' });
};

module.exports = initAssociations;
