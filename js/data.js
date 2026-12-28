/**
 * ThaparPulse - Real TIET Patiala Seed Data
 */

const THAPAR_DATA = {
  // Official TIET 3-digit Branch Code Table
  branchCodes: {
    // Core Computer Science & IT
    "017": { code: "COPC", name: "Computer Science & Engineering (COPC)", short: "COPC", stream: "CS" },
    "015": { code: "COPC", name: "Computer Science & Engineering (COPC)", short: "COPC", stream: "CS" },
    "003": { code: "COE", name: "Computer Engineering (COE)", short: "COE", stream: "CS" },
    "004": { code: "COE", name: "Computer Engineering (COE)", short: "COE", stream: "CS" },
    "016": { code: "COBS", name: "Computer Science & Business Systems (COBS)", short: "COBS", stream: "CS" },
    "034": { code: "AIML", name: "Artificial Intelligence & Machine Learning (AIML)", short: "AIML", stream: "CS" },
    "023": { code: "COSE", name: "Computer Science & Engineering (Derabassi)", short: "COSE", stream: "CS" },

    // Electronics & Electrical
    "019": { code: "ECE", name: "Electronics & Communication Engineering (ECE)", short: "ECE", stream: "EC" },
    "018": { code: "ENC", name: "Electronics & Computer Engineering (ENC)", short: "ENC", stream: "EC" },
    "006": { code: "EE", name: "Electrical Engineering (EE)", short: "EE", stream: "EE" },
    "020": { code: "EEC", name: "Electrical & Computer Engineering (EEC)", short: "EEC", stream: "EE" },
    "011": { code: "EIC", name: "Electronics (Instrumentation & Control) (EIC)", short: "EIC", stream: "EC" },

    // Mechanical & Civil
    "008": { code: "ME", name: "Mechanical Engineering (ME)", short: "ME", stream: "ME" },
    "025": { code: "LC", name: "Mechatronics Engineering", short: "Mechatronics", stream: "ME" },
    "002": { code: "CE", name: "Civil Engineering (CE)", short: "CE", stream: "CE" },
    "009": { code: "MPE", name: "Mechanical Engineering (Production) (MPE)", short: "MPE", stream: "ME" },

    // Chemical & Specialized Sciences
    "001": { code: "CHE", name: "Chemical Engineering (CHE)", short: "CHE", stream: "CH" },
    "031": { code: "BME", name: "Biomedical Engineering (BME)", short: "BME", stream: "BT" },
    "041": { code: "BT", name: "Biotechnology (BT)", short: "Biotech", stream: "BT" }
  },

  decodeRollNumber(rollNumber) {
    if (!rollNumber) return null;
    const clean = String(rollNumber).trim().replace(/\D/g, '');
    if (clean.length < 6) return null;
    
    // TIET 9-digit format: [Entry Category 1 digit][Admission Year 2 digits][Branch Code 3 digits][Serial Seq 3 digits]
    // Example: 102401742 -> Regular B.E. (1), Batch 2024 (24), Branch 017 (COPC), Seq 042
    let entryType = "Regular B.E. / B.Tech";
    let admYear = 2024;
    let branchInfo = this.branchCodes["003"]; // fallback COE
    let seqNumber = "001";

    if (clean.length >= 6) {
      const entryDigit = clean.charAt(0);
      if (entryDigit === '7') entryType = "Lateral Entry / Specialized (LEET)";
      
      // Check if starts with '10' (standard 9-digit TIET roll: 10YYBBBSS)
      let yearDigits = "24";
      let bCode = "";
      if (clean.length >= 9 && clean.startsWith('10')) {
        yearDigits = clean.substring(2, 4);
        bCode = clean.substring(4, 7);
        seqNumber = clean.substring(7);
      } else if (clean.length >= 8 && (clean.startsWith('1') || clean.startsWith('7'))) {
        yearDigits = clean.substring(1, 3);
        bCode = clean.substring(3, 6);
        seqNumber = clean.substring(6);
      } else {
        yearDigits = clean.substring(0, 2);
        bCode = clean.substring(2, 5);
      }

      const parsedYear = parseInt(yearDigits, 10);
      if (!isNaN(parsedYear)) {
        admYear = parsedYear < 50 ? 2000 + parsedYear : 1900 + parsedYear;
      }

      if (this.branchCodes[bCode]) {
        branchInfo = this.branchCodes[bCode];
      } else {
        // Fallback for short patterns
        const foundKey = Object.keys(this.branchCodes).find(k => clean.includes(k));
        if (foundKey) branchInfo = this.branchCodes[foundKey];
      }
    }

    const gradYear = admYear + 4;
    let semester = 4;
    let yearName = "2nd Year (Sophomores)";

    if (admYear >= 2025) { semester = 2; yearName = "1st Year (Freshers)"; }
    else if (admYear === 2024) { semester = 4; yearName = "2nd Year (Sophomores)"; }
    else if (admYear === 2023) { semester = 6; yearName = "3rd Year (Juniors)"; }
    else { semester = 8; yearName = "4th Year (Final Year)"; }

    return {
      entryType,
      admissionYear: admYear,
      graduationYear: gradYear,
      batchString: `Batch of ${admYear}-${String(gradYear).slice(2)}`,
      yearName,
      semester,
      branchCode: branchInfo.code,
      branchName: branchInfo.name,
      branchShort: branchInfo.short,
      stream: branchInfo.stream,
      seqNumber
    };
  },

  // Official TIET Counselling Student Status Database (from CounsStudentStatus.jsp)
  counsellingStatus: {
    session: "SESSION 2026-2027",
    enrollmentNumber: "1026020074",
    classGroup: "1B44",
    applicantName: "ABHIJIT TATHGIR",
    fatherName: "SURINDER KUMAR TATHGIR",
    pcmPercent: "98",
    tietNo: "102346",
    jeePercentile: "64.5828137",
    jeeRank: "573901",
    applicationNo: "BE/BTECH/2026/102346",
    categoryDescription: "CHILDREN OF TIET EMPLOYEES",
    allottedProgram: "BE/BTech",
    allottedBranch: "IEP between TIET and University of Queensland (CIVIL ENGINEERING)",
    semester: 1,
    seatAllottedCategory: "INTERNATIONAL ENGG. PROG."
  },

  // Official TIET Student Registry Database (Strict @thapar.edu Email <-> Roll Number Mapping)
  studentRegistry: {
    "1026020074": {
      name: "Abhijit Tathgir",
      emails: ["abhijit.tathgir@thapar.edu", "abhijittathgir@thapar.edu", "1026020074@thapar.edu"],
      group: "1B44",
      branch: "Civil Engineering (IEP - Univ of Queensland)",
      semester: 1,
      fatherName: "Surinder Kumar Tathgir",
      applicationNo: "BE/BTECH/2026/102346"
    },
    "102401742": {
      name: "Aarav Sharma",
      emails: ["aarav.sharma@thapar.edu", "aaravsharma@thapar.edu", "102401742@thapar.edu"],
      group: "2CO11",
      branch: "Computer Science & Engineering (COPC)",
      semester: 4,
      fatherName: "Rajesh Sharma",
      applicationNo: "BE/BTECH/2024/101890"
    },
    "102103890": {
      name: "Kabir Malhotra",
      emails: ["kabir.malhotra@thapar.edu", "kabirmalhotra@thapar.edu", "102103890@thapar.edu"],
      group: "4CO11",
      branch: "Computer Engineering (COE)",
      semester: 8,
      fatherName: "Sanjay Malhotra",
      applicationNo: "BE/BTECH/2021/098124"
    },
    "102315022": {
      name: "Simran Kaur",
      emails: ["simran.kaur@thapar.edu", "simrankaur@thapar.edu", "102315022@thapar.edu"],
      group: "3CO15",
      branch: "Computer Science & Business Systems (COBS)",
      semester: 6,
      fatherName: "Harpreet Singh",
      applicationNo: "BE/BTECH/2023/110294"
    }
  },

  isThaparEmail(email) {
    if (!email || typeof email !== 'string') return false;
    const clean = email.trim().toLowerCase();
    return /^[^\s@]+@(?:[a-z0-9-]+\.)*thapar\.edu$/i.test(clean);
  },

  _formatNameFromEmail(email) {
    const localPart = (email || '').split('@')[0] || '';
    const cleaned = localPart
      .replace(/_(?:be|me|mca|phd|msc|btech|mtech)\d{2}$/i, '')
      .replace(/[._\d]+/g, ' ')
      .trim();
    if (!cleaned) return 'TIET Student';
    return cleaned
      .split(/\s+/)
      .filter(Boolean)
      .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
      .join(' ');
  },

  verifyThaparCampusLogin(email, googleName = '') {
    const cleanEmail = (email || '').trim().toLowerCase();
    if (!cleanEmail) {
      return { valid: false, reason: "Please enter your @thapar.edu campus email ID." };
    }
    if (!this.isThaparEmail(cleanEmail)) {
      return {
        valid: false,
        reason: "Google sign-in failed. Only @thapar.edu accounts are permitted."
      };
    }

    const realGoogleName = googleName && googleName.trim() ? googleName.trim() : '';

    const foundEntry = Object.entries(this.studentRegistry).find(([, st]) =>
      st.emails.some(e => e.toLowerCase() === cleanEmail)
    );
    if (foundEntry) {
      const [regRoll, student] = foundEntry;
      return {
        valid: true,
        roll: regRoll,
        email: cleanEmail,
        isCounsellingAccount: regRoll === '1026020074',
        student: {
          ...student,
          name: realGoogleName || student.name
        }
      };
    }

    const localPart = cleanEmail.split('@')[0];
    const rollMatch = localPart.match(/\d{6,10}/);
    const derivedRoll = rollMatch ? rollMatch[0] : '';
    const decoded = derivedRoll ? this.decodeRollNumber(derivedRoll) : null;

    // Infer semester/year cleanly from official TIET email pattern like name_be25@thapar.edu
    let inferredSem = decoded ? decoded.semester : 1;
    if (!decoded) {
      const yrMatch = localPart.match(/_(?:be|me|mca|btech)(\d{2})$/i);
      if (yrMatch) {
        const admYear = 2000 + parseInt(yrMatch[1], 10);
        if (admYear >= 2026) inferredSem = 1;
        else if (admYear === 2025) inferredSem = 2;
        else if (admYear === 2024) inferredSem = 4;
        else if (admYear === 2023) inferredSem = 6;
        else inferredSem = 8;
      }
    }

    const displayName = realGoogleName || this._formatNameFromEmail(cleanEmail);

    return {
      valid: true,
      roll: derivedRoll,
      email: cleanEmail,
      isCounsellingAccount: false,
      student: {
        name: displayName,
        rollNumber: derivedRoll,
        group: '',
        branch: decoded ? decoded.branchName : 'BE / B.Tech (TIET Patiala)',
        semester: inferredSem
      }
    };
  },

  verifyEmailRollMatch(email, roll) {
    if (!email || !roll) return { valid: false, reason: "Please enter both @thapar.edu Email ID and Roll Number." };
    const cleanEmail = email.trim().toLowerCase();
    const cleanRoll = roll.trim().replace(/\D/g, '');

    if (!this.isThaparEmail(cleanEmail)) {
      return {
        valid: false,
        reason: "Only @thapar.edu campus emails are permitted to log in."
      };
    }

    // 1. Direct registry lookup by Roll Number
    if (this.studentRegistry[cleanRoll]) {
      const student = this.studentRegistry[cleanRoll];
      const matchesEmail = student.emails.some(e => e.toLowerCase() === cleanEmail);
      if (matchesEmail) {
        return { valid: true, student, roll: cleanRoll, email: cleanEmail };
      } else {
        const expectedCampusEmail = student.emails[0];
        return { 
          valid: false, 
          reason: `Email '${cleanEmail}' is NOT registered for Roll Number ${cleanRoll}. Expected: ${expectedCampusEmail}.` 
        };
      }
    }

    // 2. Direct registry lookup by Email (to catch cross-account attempts)
    const foundEntry = Object.entries(this.studentRegistry).find(([, st]) => 
      st.emails.some(e => e.toLowerCase() === cleanEmail)
    );
    if (foundEntry) {
      const [registeredRoll, student] = foundEntry;
      if (registeredRoll !== cleanRoll) {
        return {
          valid: false,
          reason: `Email '${cleanEmail}' belongs to Roll Number ${registeredRoll} (${student.name}), not ${cleanRoll}. Access declined.`
        };
      }
    }

    // 3. Name or Roll matching inside the @thapar.edu localpart
    const localPart = cleanEmail.split('@')[0].toLowerCase();
    if (localPart.includes(cleanRoll) || (cleanRoll.length >= 6 && localPart.includes(cleanRoll.slice(-4))) || localPart.length >= 2) {
      const decoded = this.decodeRollNumber(cleanRoll);
      const displayName = localPart
        .replace(/_(?:be|me|mca|phd|msc)\d{2}$/i, '')
        .replace(/[._\d]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter(Boolean)
        .map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase())
        .join(' ') || "TIET Student";
      return {
        valid: true,
        student: {
          name: displayName,
          rollNumber: cleanRoll,
          group: cleanRoll === '1026020074' ? '1B44' : '',
          branch: decoded ? decoded.branchName : "Engineering",
          semester: decoded ? decoded.semester : 1
        },
        roll: cleanRoll,
        email: cleanEmail
      };
    }

    return {
      valid: false,
      reason: `Verification Declined: '${cleanEmail}' is not a valid @thapar.edu campus ID.`
    };
  },

  // User Profile Default (populated cleanly from logged-in @thapar.edu account)
  userProfile: {
    name: "TIET Student",
    email: "",
    rollNumber: "",
    group: "",
    branch: "BE / B.Tech (TIET Patiala)",
    semester: 1,
    hostel: "TIET Hostel",
    targetAttendance: 75
  },

  // Semester-wise realistic TIET courses database
  semesterPresets: {
    1: [
      { id: "sub-101", code: "UMA010", name: "Mathematics - I (Calculus & Linear Algebra)", faculty: "Dr. Meenakshi Rana", totalClasses: 36, attendedClasses: 32, credits: 4.0 },
      { id: "sub-102", code: "UPH004", name: "Applied Physics & Mechanics", faculty: "Dr. Sanjeev Kumar", totalClasses: 30, attendedClasses: 27, credits: 3.5 },
      { id: "sub-103", code: "UEE001", name: "Electrical Engineering Fundamentals", faculty: "Dr. Vikas Goyal", totalClasses: 28, attendedClasses: 22, credits: 3.5 },
      { id: "sub-104", code: "UTA007", name: "Computer Programming in C", faculty: "Dr. Anju Sharma", totalClasses: 34, attendedClasses: 30, credits: 4.0 },
      { id: "sub-105", code: "UHU003", name: "Professional Communication", faculty: "Prof. Sonia Sharma", totalClasses: 24, attendedClasses: 19, credits: 2.0 },
      { id: "sub-106", code: "UEN002", name: "Energy & Environment", faculty: "Dr. Radhika Sen", totalClasses: 20, attendedClasses: 17, credits: 2.0 }
    ],
    2: [
      { id: "sub-201", code: "UMA004", name: "Mathematics - II (Differential Equations)", faculty: "Dr. Amit Verma", totalClasses: 36, attendedClasses: 31, credits: 4.0 },
      { id: "sub-202", code: "UCB008", name: "Applied Chemistry & Lab", faculty: "Dr. Amjad Ali", totalClasses: 30, attendedClasses: 25, credits: 3.5 },
      { id: "sub-203", code: "UTA018", name: "Object Oriented Programming (C++)", faculty: "Dr. Seema Bawa", totalClasses: 36, attendedClasses: 32, credits: 4.0 },
      { id: "sub-204", code: "UES009", name: "Mechanics for Engineers", faculty: "Dr. Tarun Garg", totalClasses: 28, attendedClasses: 21, credits: 3.5 },
      { id: "sub-205", code: "UTA015", name: "Engineering Drawing & Graphics (ED)", faculty: "Prof. H. S. Bawa", totalClasses: 32, attendedClasses: 28, credits: 3.0 },
      { id: "sub-206", code: "UTA024", name: "Engineering Design Project - I", faculty: "Dr. Kuldeep Singh", totalClasses: 24, attendedClasses: 22, credits: 2.0 }
    ],
    3: [
      { id: "sub-301", code: "UCS301", name: "Data Structures & Algorithms", faculty: "Dr. Rajesh Kumar", totalClasses: 36, attendedClasses: 32, credits: 4.0 },
      { id: "sub-302", code: "UCS303", name: "Operating Systems", faculty: "Dr. Neha Garg", totalClasses: 30, attendedClasses: 24, credits: 3.5 },
      { id: "sub-303", code: "UEC001", name: "Electronic Devices & Digital Circuits", faculty: "Dr. Alpana Aggarwal", totalClasses: 32, attendedClasses: 26, credits: 3.5 },
      { id: "sub-304", code: "UMA011", name: "Numerical Analysis & Complex Variables", faculty: "Dr. Meenakshi", totalClasses: 28, attendedClasses: 20, credits: 3.5 },
      { id: "sub-305", code: "UTA025", name: "Engineering Design Project - II", faculty: "Dr. Ashutosh Mishra", totalClasses: 24, attendedClasses: 22, credits: 2.5 }
    ],
    4: [
      { id: "sub-1", code: "UCS415", name: "Design & Analysis of Algorithms", faculty: "Dr. Rajesh Kumar", totalClasses: 32, attendedClasses: 28, credits: 4.0 },
      { id: "sub-2", code: "UCS303", name: "Operating Systems", faculty: "Dr. Neha Garg", totalClasses: 30, attendedClasses: 22, credits: 3.5 },
      { id: "sub-3", code: "UCS405", name: "Discrete Mathematical Structures", faculty: "Dr. Amit Verma", totalClasses: 28, attendedClasses: 20, credits: 3.5 },
      { id: "sub-4", code: "UTA018", name: "Object Oriented Programming (C++)", faculty: "Dr. Seema Bawa", totalClasses: 36, attendedClasses: 31, credits: 4.0 },
      { id: "sub-5", code: "UHU003", name: "Professional Communication", faculty: "Prof. Sonia Sharma", totalClasses: 24, attendedClasses: 17, credits: 2.0 },
      { id: "sub-6", code: "UCS414", name: "Computer Networks & Security", faculty: "Dr. Harpreet Singh", totalClasses: 26, attendedClasses: 18, credits: 3.5 }
    ],
    5: [
      { id: "sub-501", code: "UCS503", name: "Software Engineering & Agile Methodologies", faculty: "Dr. Inderveer Chana", totalClasses: 34, attendedClasses: 30, credits: 4.0 },
      { id: "sub-502", code: "UCS505", name: "Computer Architecture & Organization", faculty: "Dr. Maninder Singh", totalClasses: 32, attendedClasses: 25, credits: 3.5 },
      { id: "sub-503", code: "UCS510", name: "Database Management Systems (DBMS)", faculty: "Dr. Prashant Singh", totalClasses: 36, attendedClasses: 31, credits: 4.0 },
      { id: "sub-504", code: "UCS512", name: "Theory of Computation & Automata", faculty: "Dr. Vinay Arora", totalClasses: 30, attendedClasses: 22, credits: 3.5 },
      { id: "sub-505", code: "UCS515", name: "Web Technologies & Cloud Applications", faculty: "Dr. Parteek Kumar", totalClasses: 28, attendedClasses: 24, credits: 3.0 }
    ],
    6: [
      { id: "sub-601", code: "UCS608", name: "Compiler Construction & Design", faculty: "Dr. R. K. Sharma", totalClasses: 32, attendedClasses: 28, credits: 3.5 },
      { id: "sub-602", code: "UCS616", name: "Machine Learning & Pattern Recognition", faculty: "Dr. Shivani Goel", totalClasses: 36, attendedClasses: 31, credits: 4.0 },
      { id: "sub-603", code: "UCS614", name: "Cloud Computing & Distributed Systems", faculty: "Dr. Avinash Sharma", totalClasses: 30, attendedClasses: 25, credits: 3.5 },
      { id: "sub-604", code: "UCS617", name: "Cryptography & Network Security", faculty: "Dr. Hemraj Saini", totalClasses: 28, attendedClasses: 21, credits: 3.5 },
      { id: "sub-605", code: "UTA026", name: "Capstone Project (Phase - I)", faculty: "Prof. Project Head", totalClasses: 20, attendedClasses: 19, credits: 3.0 }
    ],
    7: [
      { id: "sub-701", code: "UCS701", name: "Artificial Intelligence & Deep Learning", faculty: "Dr. Deepak Garg", totalClasses: 34, attendedClasses: 30, credits: 4.0 },
      { id: "sub-702", code: "UCS704", name: "DevOps & Microservices Architecture", faculty: "Dr. Rohit Saxena", totalClasses: 30, attendedClasses: 26, credits: 3.5 },
      { id: "sub-703", code: "UCS742", name: "Big Data Analytics & Spark", faculty: "Dr. Anju Bala", totalClasses: 28, attendedClasses: 22, credits: 3.5 },
      { id: "sub-704", code: "UCS794", name: "Capstone Project (Phase - II)", faculty: "Department Committee", totalClasses: 24, attendedClasses: 23, credits: 4.0 },
      { id: "sub-705", code: "UHU008", name: "Engineering Economics & Management", faculty: "Dr. Ravi Kiran", totalClasses: 24, attendedClasses: 19, credits: 2.0 }
    ],
    8: [
      { id: "sub-801", code: "UCS802", name: "Industry Internship / Project Semester", faculty: "TIET Placement & TPO", totalClasses: 40, attendedClasses: 38, credits: 16.0 },
      { id: "sub-802", code: "UCS803", name: "System Design & Large Scale Scalability", faculty: "Dr. Maninder Singh", totalClasses: 28, attendedClasses: 24, credits: 4.0 }
    ]
  },

  // Subjects & Attendance Preset (defaults to current semester)
  attendanceSubjects: [
    { id: "sub-1", code: "UCS415", name: "Design & Analysis of Algorithms", faculty: "Dr. Rajesh Kumar", totalClasses: 32, attendedClasses: 28, credits: 4.0 },
    { id: "sub-2", code: "UCS303", name: "Operating Systems", faculty: "Dr. Neha Garg", totalClasses: 30, attendedClasses: 22, credits: 3.5 },
    { id: "sub-3", code: "UCS405", name: "Discrete Mathematical Structures", faculty: "Dr. Amit Verma", totalClasses: 28, attendedClasses: 20, credits: 3.5 },
    { id: "sub-4", code: "UTA018", name: "Object Oriented Programming (C++)", faculty: "Dr. Seema Bawa", totalClasses: 36, attendedClasses: 31, credits: 4.0 },
    { id: "sub-5", code: "UHU003", name: "Professional Communication", faculty: "Prof. Sonia Sharma", totalClasses: 24, attendedClasses: 17, credits: 2.0 },
    { id: "sub-6", code: "UCS414", name: "Computer Networks & Security", faculty: "Dr. Harpreet Singh", totalClasses: 26, attendedClasses: 18, credits: 3.5 }
  ],

  // Rideshare Cab Pool Listings
  rideshares: [
    {
      id: "ride-1",
      creatorName: "Kabir Malhotra",
      creatorRoll: "102103890",
      creatorPhone: "9876543210",
      fromLocation: "Hostel J / Gate 1",
      toLocation: "Rajpura Railway Station",
      date: "2026-08-23",
      departureTime: "04:30 PM",
      totalSeats: 4,
      seatsAvailable: 2,
      estimatedFareTotal: 700,
      farePerHead: 175,
      luggageAllowed: "Medium Suitcase + Backpack",
      femaleOnly: false,
      notes: "Catching Vande Bharat Express to Delhi at 5:45 PM. AC Cab booked via Uber XL."
    },
    {
      id: "ride-2",
      creatorName: "Simran Kaur",
      creatorRoll: "102315022",
      creatorPhone: "9812345678",
      fromLocation: "Hostel E (Girls Hostel)",
      toLocation: "Chandigarh Airport (IXC)",
      date: "2026-08-24",
      departureTime: "08:00 AM",
      totalSeats: 4,
      seatsAvailable: 3,
      estimatedFareTotal: 1400,
      farePerHead: 350,
      luggageAllowed: "1 Large Bag + Handbag",
      femaleOnly: true,
      notes: "Indigo Flight 6E-243 at 11:30 AM. Safe driver, female co-passengers only please!"
    },
    {
      id: "ride-3",
      creatorName: "Rohan Singla",
      creatorRoll: "102208112",
      creatorPhone: "9988776655",
      fromLocation: "Gate 2 (Nirvana Side)",
      toLocation: "Elante Mall, Chandigarh",
      date: "2026-08-23",
      departureTime: "01:30 PM",
      totalSeats: 4,
      seatsAvailable: 1,
      estimatedFareTotal: 1200,
      farePerHead: 300,
      luggageAllowed: "Backpack Only",
      femaleOnly: false,
      notes: "Saturday hangout with friends. Returning by 9:00 PM (same cab split if interested)."
    },
    {
      id: "ride-4",
      creatorName: "Ananya Gupta",
      creatorRoll: "102203119",
      creatorPhone: "9776655443",
      fromLocation: "Hostel I / Library Circle",
      toLocation: "Delhi Kashmere Gate ISBT",
      date: "2026-08-28",
      departureTime: "06:00 AM",
      totalSeats: 4,
      seatsAvailable: 2,
      estimatedFareTotal: 3200,
      farePerHead: 800,
      luggageAllowed: "1 Heavy Trolley",
      femaleOnly: false,
      notes: "Long weekend break! Direct Ertiga cab booked from Patiala to Delhi."
    }
  ],

  // Mess Menus by Hostel and Day
  messMenus: {
    "Hostel J": {
      "Monday": {
        breakfast: ["Aloo Pyaz Paratha (2 pcs)", "Fresh Curd & Pickle", "Sprouts", "Tea & Coffee", "Bread Butter Jam"],
        lunch: ["Rajma Masala (Punjabi Style)", "Jeera Rice", "Aloo Gobi Dry", "Tandoori Roti", "Boondi Raita", "Green Salad"],
        snacks: ["Crispy Samosa (1 pc)", "Mint & Imli Chutney", "Hot Adrak Chai"],
        dinner: ["Kadai Paneer", "Dal Makhani", "Steamed Rice", "Butter Naan / Roti", "Gulab Jamun (Warm)"]
      },
      "Tuesday": {
        breakfast: ["Idli & Medu Vada", "Coconut Chutney", "Hot Vegetable Sambar", "Tea & Coffee", "Fresh Banana"],
        lunch: ["Kadhi Pakoda", "Steamed Rice", "Bhindi Do Pyaza", "Fresh Phulka", "Cucumber Raita", "Papad"],
        snacks: ["Veg Cutlet (2 pcs)", "Tomato Ketchup", "Hot Masala Chai"],
        dinner: ["Shahi Paneer", "Yellow Dal Tadka", "Peas Pulao", "Tawa Roti", "Rice Kheer"]
      },
      "Wednesday": {
        breakfast: ["Poha with Peanuts & Sev", "Fruits", "Bread & Jam", "Cutting Chai / Milk"],
        lunch: ["Chole Masala (Amritsari)", "Bhature / Poori", "Jeera Rice", "Boondi Raita", "Pickled Onions"],
        snacks: ["Bread Pakoda (1 pc)", "Green Chutney", "Special Chai"],
        dinner: ["Mix Veg Handi", "Dal Tadka", "Steamed Rice", "Phulka Roti", "Ice Cream Cup"]
      },
      "Thursday": {
        breakfast: ["Gobhi Paratha with Butter", "Curd & Pickle", "Cornflakes with Milk", "Hot Tea / Coffee"],
        lunch: ["Black Chana Masala", "Aloo Capsicum", "Steamed Rice", "Roti", "Mix Raita", "Salad"],
        snacks: ["Pav Bhaji (2 Pav)", "Butter Pav", "Cardamom Tea"],
        dinner: ["Paneer Butter Masala", "Dal Fry", "Jeera Rice", "Butter Roti", "Rasgulla"]
      },
      "Friday": {
        breakfast: ["Uttapam (Onion/Tomato)", "Coconut Chutney & Sambar", "Sprouts Salad", "Tea & Coffee"],
        lunch: ["Dal Makhani (Slow cooked)", "Shahi Paneer", "Dum Aloo Kashmiri", "Jeera Rice", "Naan / Phulka", "Raita"],
        snacks: ["Maggi Noodles / Macaroni", "Tomato Sauce", "Hot Ginger Tea"],
        dinner: ["Veg Biryani with Salan", "Paneer Tikka Gravy", "Raita", "Roti", "Moong Dal Halwa"]
      },
      "Saturday": {
        breakfast: ["Methi Thepla / Paratha", "Aloo Sabzi", "Curd & Pickle", "Tea / Bournvita"],
        lunch: ["Lauki Kofta", "Yellow Moong Dal", "Steamed Rice", "Phulka", "Pineapple Raita"],
        snacks: ["Aloo Tikki Chaat", "Dahi & Chutneys", "Tea"],
        dinner: ["Paneer Lababdar", "Dal Tadka", "Rice", "Roti", "Custard Fruit Jelly"]
      },
      "Sunday": {
        breakfast: ["Special Chole Bhature (Unlimited)", "Sweet Lassi / Tea", "Fresh Papaya"],
        lunch: ["Veg Pulao", "Boondi Raita", "Soya Chaap Gravy", "Phulka", "Papad & Salad"],
        snacks: ["Biscuit & Cookies Platter", "Filter Coffee / Milk Tea"],
        dinner: ["Special Sunday Feast: Paneer Pasanda", "Dal Bukhara", "Kashmiri Pulao", "Butter Naan", "Jalebi with Rabri"]
      }
    },
    "Hostel M": {
      "Monday": {
        breakfast: ["Paneer Paratha (2 pcs)", "Curd & Pickle", "Tea / Coffee"],
        lunch: ["Dal Makhani", "Jeera Rice", "Mix Veg", "Roti", "Boondi Raita"],
        snacks: ["Veg Sandwich (Grilled)", "Hot Tea"],
        dinner: ["Matar Paneer", "Yellow Dal", "Rice", "Phulka", "Gulab Jamun"]
      },
      "Tuesday": {
        breakfast: ["Poha with Sprouts", "Bread Toast", "Hot Chai"],
        lunch: ["Rajma Masala", "Steamed Rice", "Aloo Jeera", "Roti", "Curd"],
        snacks: ["Samosa with Mint Chutney", "Chai"],
        dinner: ["Paneer Bhurji", "Dal Tadka", "Jeera Rice", "Tawa Roti", "Custard"]
      },
      "Wednesday": {
        breakfast: ["Aloo Pyaz Paratha", "Butter & Curd", "Cornflakes", "Tea"],
        lunch: ["Kadhi Pakoda", "Steamed Rice", "Bhindi Fry", "Roti", "Salad"],
        snacks: ["Macaroni Pasta", "Masala Chai"],
        dinner: ["Kadai Paneer", "Black Dal", "Steamed Rice", "Tandoori Roti", "Ice Cream"]
      },
      "Thursday": {
        breakfast: ["Idli Sambar & Chutney", "Boiled Eggs / Sprouts", "Coffee"],
        lunch: ["Amritsari Chole", "Jeera Rice", "Aloo Gobi", "Phulka", "Raita"],
        snacks: ["Bread Pakoda", "Tamarind Chutney", "Ginger Tea"],
        dinner: ["Shahi Paneer", "Moong Dal Tadka", "Peas Pulao", "Roti", "Rasgulla"]
      },
      "Friday": {
        breakfast: ["Gobi Paratha", "Fresh Curd & Pickle", "Bread Jam", "Tea"],
        lunch: ["Dal Makhani", "Chana Masala", "Rice", "Butter Naan / Phulka", "Raita"],
        snacks: ["Maggi Masala", "Tea / Coffee"],
        dinner: ["Paneer Tikka Gravy", "Arhar Dal", "Veg Biryani", "Roti", "Moong Dal Halwa"]
      },
      "Saturday": {
        breakfast: ["Besan Chilla & Mint Chutney", "Fruits", "Milk / Chai"],
        lunch: ["Mix Chana Dal", "Aloo Baingan", "Steamed Rice", "Phulka", "Salad"],
        snacks: ["Aloo Patties", "Ketchup & Chai"],
        dinner: ["Malai Kofta", "Yellow Dal", "Jeera Rice", "Roti", "Rice Kheer"]
      },
      "Sunday": {
        breakfast: ["Special Chole Bhature", "Sweet Lassi", "Banana"],
        lunch: ["Soya Chaap Gravy", "Veg Pulao", "Boondi Raita", "Roti", "Papad"],
        snacks: ["Cream Roll / Cookies", "Coffee"],
        dinner: ["Sunday Feast: Paneer Lababdar", "Dal Bukhara", "Butter Naan", "Jalebi"]
      }
    },
    "Hostel H": {
      "Monday": {
        breakfast: ["Aloo Paratha with White Butter", "Curd", "Sprouts", "Tea & Coffee"],
        lunch: ["Amritsari Chole", "Jeera Rice", "Aloo Shimlamirch", "Roti", "Raita"],
        snacks: ["French Fries & Tea", "Ketchup"],
        dinner: ["Kadai Paneer", "Dal Makhani", "Pulao", "Naan / Roti", "Moong Dal Halwa"]
      },
      "Tuesday": {
        breakfast: ["Masala Dosa / Uttapam", "Coconut Chutney & Sambar", "Tea"],
        lunch: ["Rajma Kashmiri", "Basmati Rice", "Gajar Matar", "Roti", "Boondi Raita"],
        snacks: ["Samosa Chaat", "Cardamom Tea"],
        dinner: ["Palak Paneer", "Dal Tadka", "Steamed Rice", "Phulka", "Fruit Custard"]
      },
      "Wednesday": {
        breakfast: ["Methi Paratha & Curd", "Toast & Jam", "Milk / Coffee"],
        lunch: ["Punjabi Kadhi", "Jeera Rice", "Aloo Methi", "Roti", "Onion Salad"],
        snacks: ["Paneer Bread Roll", "Mint Chutney", "Adrak Chai"],
        dinner: ["Paneer Do Pyaza", "Black Masoor", "Rice", "Butter Roti", "Ice Cream Brick"]
      },
      "Thursday": {
        breakfast: ["Poha & Roasted Peanuts", "Sprouted Chana", "Cutting Chai"],
        lunch: ["Black Chana Curry", "Steamed Rice", "Tawa Mix Veg", "Roti", "Curd"],
        snacks: ["Veg Spring Roll", "Schezwan Dip", "Tea"],
        dinner: ["Shahi Paneer", "Arhar Dal Fry", "Peas Pulao", "Roti", "Hot Gulab Jamun"]
      },
      "Friday": {
        breakfast: ["Paneer Paratha (2 pcs)", "White Butter & Pickle", "Tea / Coffee"],
        lunch: ["Special Dal Makhani", "Aloo Dum", "Jeera Rice", "Naan", "Mix Raita"],
        snacks: ["Hot Maggi & Bun Maska", "Filter Coffee"],
        dinner: ["Mutton/Soya Rogan Gravy", "Paneer Butter Masala", "Biryani", "Phulka", "Sooji Halwa"]
      },
      "Saturday": {
        breakfast: ["Puri Bhaji", "Pickle", "Sweet Lassi / Chai"],
        lunch: ["Yellow Moong Dal", "Cabbage Peas", "Rice", "Phulka", "Cucumber Raita"],
        snacks: ["Dahi Bhalla / Aloo Tikki", "Masala Chai"],
        dinner: ["Chilli Paneer Gravy", "Dal Tadka", "Veg Fried Rice", "Roti", "Milk Cake"]
      },
      "Sunday": {
        breakfast: ["Chole Bhature (Unlimited)", "Masala Chai", "Seasonal Fruit"],
        lunch: ["Dal Handi", "Kashmiri Pulao", "Aloo Gobi", "Roti", "Papad & Raita"],
        snacks: ["Savoury Namkeen & Cake", "Coffee"],
        dinner: ["Sunday Royal Dinner: Paneer Makhani", "Dal Tadka", "Butter Naan", "Hot Jalebi"]
      }
    },
    "Hostel E (Girls)": {
      "Monday": {
        breakfast: ["Paneer Onion Paratha", "Amul Curd", "Fresh Cut Fruits", "Tea / Green Tea"],
        lunch: ["Dal Makhani", "Steamed Basmati Rice", "Bhindi Masala", "Phulka", "Cucumber Raita"],
        snacks: ["Red Sauce Pasta", "Hot Masala Chai"],
        dinner: ["Shahi Paneer", "Arhar Dal Tadka", "Jeera Rice", "Butter Roti", "Hot Brownie with Fudge"]
      },
      "Tuesday": {
        breakfast: ["Oats & Cornflakes Bowl", "Idli Sambar", "Filter Coffee"],
        lunch: ["Rajma Masala", "Jeera Rice", "Aloo Matar", "Phulka", "Boondi Raita"],
        snacks: ["Cheese Grilled Sandwich", "Lemon Iced Tea / Chai"],
        dinner: ["Matar Paneer", "Yellow Moong Dal", "Steamed Rice", "Roti", "Rice Kheer"]
      },
      "Wednesday": {
        breakfast: ["Gobi Paratha with Butter", "Curd", "Papaya / Banana", "Tea"],
        lunch: ["Kadhi Pakoda", "Basmati Rice", "Mix Veg Dry", "Phulka", "Papad"],
        snacks: ["Crispy Vada Pav", "Mint Chutney", "Ginger Tea"],
        dinner: ["Kadai Paneer", "Black Urad Dal", "Peas Pulao", "Butter Roti", "Vanilla Chocobar"]
      },
      "Thursday": {
        breakfast: ["Poha with Pomegranate", "Bread Butter Jam", "Milk / Coffee"],
        lunch: ["Amritsari Chole", "Jeera Rice", "Jeera Aloo", "Phulka", "Pineapple Raita"],
        snacks: ["Veg Momos with Red Chutney", "Masala Chai"],
        dinner: ["Paneer Lababdar", "Dal Tadka", "Steamed Rice", "Tandoori Roti", "Warm Gulab Jamun"]
      },
      "Friday": {
        breakfast: ["Mix Veg Uttapam", "Sambar & Peanut Chutney", "Fresh Fruits", "Tea"],
        lunch: ["Slow-Cooked Dal Makhani", "Soya Chaap Curry", "Rice", "Garlic Naan", "Raita"],
        snacks: ["Chilli Garlic Noodles", "Cardamom Tea"],
        dinner: ["Paneer Butter Masala", "Hydrabadi Veg Biryani", "Mirchi Salan", "Roti", "Walnut Brownie"]
      },
      "Saturday": {
        breakfast: ["Aloo Pyaz Paratha", "Dahi & Mango Pickle", "Green Tea / Coffee"],
        lunch: ["Yellow Toor Dal", "Lauki Chana", "Steamed Rice", "Phulka", "Salad"],
        snacks: ["Papdi Chaat", "Sweet Tamarind & Mint Dip", "Chai"],
        dinner: ["Malai Kofta", "Moong Dal Fry", "Jeera Rice", "Roti", "Fruit Custard"]
      },
      "Sunday": {
        breakfast: ["Special Chole Bhature", "Rose Lassi", "Watermelon Cubes"],
        lunch: ["Palak Corn", "Veg Pulao", "Boondi Raita", "Phulka", "Roasted Papad"],
        snacks: ["Chocolate Muffin / Cookie", "Cold Coffee / Tea"],
        dinner: ["Sunday Gala: Shahi Paneer", "Dal Bukhara", "Butter Naan", "Gajar Halwa / Rabri Jalebi"]
      }
    }
  },

  // Food Spots & Hangouts (COS, G-Block, Nirvana, Jaggi)
  foodSpots: [
    {
      id: "spot-1",
      name: "COS (Center of Studies) Food Kiosks",
      location: "Central Campus Near Library",
      famousFor: "Rolls Nation, Nescafe Frappe, Waffles, SubHub",
      timings: "9:00 AM - 1:00 AM",
      crowdLevel: "Moderate (10 min wait)",
      deliveryNumber: "+919872100112",
      rating: 4.6
    },
    {
      id: "spot-2",
      name: "Nirvana Food Court",
      location: "Near Gate 2 / Hostel PG",
      famousFor: "Butter Chicken, Shawarma, Chai Nagri, Dosa Planet",
      timings: "11:00 AM - 2:30 AM (Late Night)",
      crowdLevel: "High (Peak hours 9 PM - 12 AM)",
      deliveryNumber: "+919872155667",
      rating: 4.8
    },
    {
      id: "spot-3",
      name: "G-Block Canteen & Juice Bar",
      location: "G-Block Academic Complex",
      famousFor: "Fresh Mosambi Juice, Grilled Cheese Sandwiches, Cold Coffee",
      timings: "8:30 AM - 6:00 PM",
      crowdLevel: "High between 12:45 PM - 1:45 PM (Class change)",
      deliveryNumber: "+919872188990",
      rating: 4.4
    },
    {
      id: "spot-4",
      name: "Jaggi Sweet Shop & Fast Food",
      location: "Just outside Thapar Gate 1",
      famousFor: "Authentic Patiala Lassi, Chole Kulche, Desi Ghee Jalebi",
      timings: "8:00 AM - 11:00 PM",
      crowdLevel: "Moderate",
      deliveryNumber: "+919872133441",
      rating: 4.7
    }
  ],

  // Academic PYQs & Study Vault (PDF, PPT, DOC, Handwritten Notes)
  academicVault: [
    {
      id: "pyq-1",
      courseCode: "UCS415",
      title: "Design & Analysis of Algorithms - EST 2025 Solved Paper",
      type: "EST",
      format: "PDF",
      branch: "Computer Science & Engineering (COPC)",
      branchCode: "COPC",
      semester: 4,
      year: "2025",
      fileSize: "3.4 MB",
      uploader: "Aniket (COE '24 Topper)",
      rating: 4.9,
      downloads: 480,
      tags: ["Dynamic Programming", "Greedy", "Graph Algorithms", "NP-Complete"],
      pages: [
        {
          heading: "Section A: Divide & Conquer and Recurrences",
          content: "Q1. Solve the recurrence relation T(n) = 2T(n/2) + n log n using Master's Theorem.\n\nSolution: Here a = 2, b = 2, f(n) = n log n. Since log_b(a) = log_2(2) = 1, we have n^{log_b(a)} = n^1 = n. Comparing f(n) with n, f(n) grows strictly faster by a polylogarithmic factor. Thus, Case 2 Extended applies:\nT(n) = Θ(n log^2 n)."
        },
        {
          heading: "Section B: Dynamic Programming (0/1 Knapsack & LCS)",
          content: "Q2. Formulate the Bellman Equation for the 0/1 Knapsack problem with capacity W and items (w_i, v_i).\n\nDP State: DP[i][w] represents the maximum profit using a subset of items from 1 to i with max capacity w.\nTransition:\nDP[i][w] = DP[i-1][w]  if w_i > w\nDP[i][w] = max(DP[i-1][w], DP[i-1][w - w_i] + v_i)  if w_i <= w.\nTime Complexity: O(n * W), Space Complexity: O(n * W) optimizable to O(W)."
        },
        {
          heading: "Section C: Graph Algorithms (Dijkstra vs Bellman-Ford)",
          content: "Q3. Explain why Dijkstra's algorithm fails with negative edge weights and how Bellman-Ford resolves it.\n\nExplanation: Dijkstra greedily marks vertices as 'visited/finalized' assuming edge relaxations only increase distances. Negative weight cycles violate this optimality substructure. Bellman-Ford relaxes all |E| edges |V|-1 times, guaranteeing correct shortest paths in O(V * E) time."
        }
      ]
    },
    {
      id: "pyq-2",
      courseCode: "UCS303",
      title: "Operating Systems - Complete Lecture Slides & Architecture",
      type: "PPT",
      format: "PPT",
      branch: "Computer Engineering (COE)",
      branchCode: "COE",
      semester: 4,
      year: "2025",
      fileSize: "6.8 MB",
      uploader: "Prof. Operating Systems Head",
      rating: 4.8,
      downloads: 620,
      tags: ["Process Scheduling", "Semaphores", "Deadlocks", "Virtual Memory"],
      pages: [
        {
          heading: "Slide 1: CPU Scheduling & Multithreading",
          content: "• CPU-I/O Burst Cycle: Process execution consists of alternating CPU execution and I/O wait bursts.\n• Preemptive vs Non-Preemptive Scheduling Algorithms:\n  - FCFS (First-Come, First-Served)\n  - SJF (Shortest Job First - Optimal average wait time)\n  - Round Robin (Time quantum based for interactive timesharing)\n• Multilevel Feedback Queue Scheduling (MLFQ)."
        },
        {
          heading: "Slide 2: Synchronization & Classic IPC Problems",
          content: "• The Critical Section Problem: Mutual Exclusion, Progress, Bounded Waiting.\n• Hardware atomic instructions (TestAndSet, CompareAndSwap).\n• Semaphores:\n  - Counting Semaphores (Resource pooling)\n  - Binary Semaphores (Mutex locks)\n• Classic Problems:\n  - Producer-Consumer (Bounded Buffer)\n  - Readers-Writers with Starvation Prevention\n  - Dining Philosophers Problem."
        },
        {
          heading: "Slide 3: Deadlock Characterization & Prevention",
          content: "• Coffman's 4 Necessary Conditions for Deadlock:\n  1. Mutual Exclusion\n  2. Hold and Wait\n  3. No Preemption\n  4. Circular Wait\n• Deadlock Avoidance: Banker's Algorithm (Safety State Algorithm).\n• Deadlock Detection and Recovery through Resource Allocation Graphs (RAG)."
        }
      ]
    },
    {
      id: "pyq-3",
      courseCode: "UTA018",
      title: "OOP in C++ Lab Manual & Assignment Code Report",
      type: "DOC",
      format: "DOC",
      branch: "All Branches (1st/2nd Year)",
      branchCode: "Common",
      semester: 2,
      year: "2025",
      fileSize: "2.5 MB",
      uploader: "Priya S. (CGPA 9.8)",
      rating: 5.0,
      downloads: 1250,
      tags: ["Polymorphism", "Virtual Functions", "Templates", "STL Vectors"],
      pages: [
        {
          heading: "Experiment 1: Polymorphism & Pure Virtual Functions",
          content: "Objective: Implement runtime polymorphism using abstract base class Shape with virtual area() and perimeter() methods.\n\nCode Structure:\nclass Shape {\npublic:\n    virtual double area() const = 0; // Pure virtual function\n    virtual ~Shape() {}\n};\n\nclass Circle : public Shape {\n    double radius;\npublic:\n    Circle(double r) : radius(r) {}\n    double area() const override { return 3.14159 * radius * radius; }\n};"
        },
        {
          heading: "Experiment 2: C++ STL Containers & Lambda Functions",
          content: "Objective: Benchmarking std::vector vs std::list performance for high-frequency insertions.\n\nKey Findings:\n- std::vector provides O(1) random access and contiguous cache locality.\n- std::sort() outperforms list sorting due to Introsort (quicksort + heapsort hybrid).\n- Custom comparators implemented via lambda expressions: [](const Student& a, const Student& b) { return a.cgpa > b.cgpa; }."
        }
      ]
    },
    {
      id: "pyq-4",
      courseCode: "UMA010",
      title: "Mathematics-I (Calculus & Linear Algebra) Past 5 Year Papers",
      type: "EST",
      format: "PDF",
      branch: "All Branches (1st Year Common)",
      branchCode: "Common",
      semester: 1,
      year: "2020-2025",
      fileSize: "7.2 MB",
      uploader: "Maths Society TIET",
      rating: 4.9,
      downloads: 2100,
      tags: ["Eigen Values", "Taylor Series", "Multiple Integrals", "Rank of Matrix"],
      pages: [
        {
          heading: "Part 1: Cayley-Hamilton Theorem & Matrix Inversion",
          content: "Statement: Every square matrix satisfies its own characteristic equation |A - λI| = 0.\n\nApplication: Compute A^4 and A^{-1} for matrix A = [[2, 1], [1, 2]].\nCharacteristic polynomial: λ^2 - 4λ + 3 = 0.\nBy Cayley-Hamilton: A^2 - 4A + 3I = 0 => A^{-1} = (4I - A) / 3."
        },
        {
          heading: "Part 2: Double & Triple Integrals over Polar Regions",
          content: "Evaluate ∬_R e^{-(x^2 + y^2)} dx dy over the first quadrant where x, y >= 0.\n\nTransforming to polar coordinates (x = r cos θ, y = r sin θ, Jacobian = r):\nIntegral = ∫_0^{π/2} dθ ∫_0^∞ e^{-r^2} r dr = (π/2) * [-e^{-r^2}/2]_0^∞ = π / 4."
        }
      ]
    },
    {
      id: "pyq-5",
      courseCode: "UEE001",
      title: "Electrical & Electronics Formula Summary Presentation",
      type: "PPT",
      format: "PPT",
      branch: "Electrical & Electronics (ECE / EE / EEC)",
      branchCode: "ECE",
      semester: 1,
      year: "2025",
      fileSize: "4.5 MB",
      uploader: "IEEE Student Chapter",
      rating: 4.7,
      downloads: 890,
      tags: ["Thevenin Theorem", "AC Circuits", "Transformers", "Diode Rectifiers"],
      pages: [
        {
          heading: "Slide 1: DC Network Theorems Cheat Sheet",
          content: "• Thevenin's Theorem: Any linear two-terminal circuit can be replaced by an equivalent voltage source V_th in series with resistance R_th.\n• Norton's Theorem: Dual of Thevenin (I_N in parallel with R_N = R_th).\n• Maximum Power Transfer Theorem: P_max occurs when load resistance R_L = R_th. Formula: P_max = V_th^2 / (4 * R_th)."
        },
        {
          heading: "Slide 2: AC Steady State & Resonance",
          content: "• Phasor Analysis: V = I * Z, where Z = R + j(X_L - X_C).\n• Series RLC Resonance Frequency: f_0 = 1 / (2π √(LC)).\n• Quality Factor Q = (ω_0 * L) / R = Bandwidth Selectivity."
        }
      ]
    },
    {
      id: "pyq-6",
      courseCode: "UCS405",
      title: "Discrete Mathematical Structures MST Solved Paper",
      type: "MST",
      format: "PDF",
      branch: "Computer Science & Engineering (COPC)",
      branchCode: "COPC",
      semester: 3,
      year: "2024",
      fileSize: "2.6 MB",
      uploader: "Aryan K.",
      rating: 4.6,
      downloads: 410,
      tags: ["Recurrence Relations", "Pigeonhole Principle", "Tree Traversals"],
      pages: [
        {
          heading: "MST Question 1: Generating Functions",
          content: "Q: Find the closed-form generating function for sequence a_n = 3^n - 2^n for n >= 0.\n\nSolution: G(x) = ∑_{n=0}^∞ (3^n - 2^n) x^n = 1/(1 - 3x) - 1/(1 - 2x) = x / ((1 - 3x)(1 - 2x))."
        }
      ]
    },
    ...(window.THAPAR_POOL_RESOURCES || [])
  ],

  // Campus Marketplace & Lost & Found
  marketplaceItems: [
    {
      id: "item-1",
      title: "Hero Sprint Pro 21-Speed Gear Bicycle",
      category: "Bicycles",
      price: 3400,
      originalPrice: 7500,
      condition: "Great (Serviced last month)",
      sellerName: "Tanmay Verma",
      sellerHostel: "Hostel J - Room 412",
      sellerPhone: "9876541230",
      description: "Smooth ride for travelling between Hostel J and G-Block / COS. Front suspension + bottle holder + strong number lock included.",
      postedDate: "2 days ago",
      iconEmoji: "🚲"
    },
    {
      id: "item-2",
      title: "Omega Engineering Drafter + T-Scale + Tube Container",
      category: "Engineering Tools",
      price: 450,
      originalPrice: 1100,
      condition: "Like New (Used for 1 sem only)",
      sellerName: "Divyansh Mehra",
      sellerHostel: "Hostel M - Room 204",
      sellerPhone: "9812349900",
      description: "Mandatory for 1st Year Engineering Drawing (ED) in C-Hall. Calibration is 100% accurate, zero scratches.",
      postedDate: "Yesterday",
      iconEmoji: "📐"
    },
    {
      id: "item-3",
      title: "Havells 1.2L Electric Kettle (Hostel Approved)",
      category: "Room Appliances",
      price: 650,
      originalPrice: 1499,
      condition: "Working Perfectly",
      sellerName: "Ritika Sethi",
      sellerHostel: "Hostel E - Room 118",
      sellerPhone: "9898981234",
      description: "Lifesaver during late night MST exams for making Maggi, green tea, and coffee. Auto-cutoff feature works.",
      postedDate: "3 days ago",
      iconEmoji: "🫖"
    },
    {
      id: "item-4",
      title: "White Chemistry Lab Coat (Size L, TIET Verified)",
      category: "Apparel & Books",
      price: 200,
      originalPrice: 450,
      condition: "Clean & Washed",
      sellerName: "Kunal Jha",
      sellerHostel: "Hostel H - Room 310",
      sellerPhone: "9765432109",
      description: "Clean lab coat with TIET logo pocket. No chemical stains.",
      postedDate: "Today",
      iconEmoji: "🥼"
    },
    {
      id: "item-5",
      title: "Bajaj Personal Room Desert Cooler 24L",
      category: "Room Appliances",
      price: 1800,
      originalPrice: 4200,
      condition: "Good Cooling (Honeycomb pads)",
      sellerName: "Sahil Arora",
      sellerHostel: "Hostel J - Room 102",
      sellerPhone: "9887766554",
      description: "Very effective cooling for Hostel non-AC rooms. Silent motor and castor wheels.",
      postedDate: "4 days ago",
      iconEmoji: "❄️"
    }
  ],

  // Lost & Found Items
  lostAndFound: [
    {
      id: "lf-1",
      type: "Found",
      title: "Boat Airdopes 141 (Black Case)",
      location: "Central Library - 2nd Floor Reading Hall",
      date: "2026-08-21",
      contactPerson: "Library Front Helpdesk / Ishan",
      status: "Unclaimed",
      details: "Left near table #14 next to the charging port. Collect by showing Bluetooth pairing on your phone."
    },
    {
      id: "lf-2",
      type: "Lost",
      title: "Casio fx-991EX ClassWiz Calculator",
      location: "LP-104 (Lecture Hall)",
      date: "2026-08-20",
      contactPerson: "Rahul (Hostel M - 9876500112)",
      status: "Lost",
      details: "Has a small Batman sticker on the slide cover. Very important for upcoming MST. Reward offered!"
    },
    {
      id: "lf-3",
      type: "Found",
      title: "Hostel Cycle Lock Keys (Set of 2 on Adidas Lanyard)",
      location: "COS Food Court Bench",
      date: "2026-08-22",
      contactPerson: "Hostel J Caretaker Office",
      status: "Unclaimed",
      details: "Handed over to Hostel J Caretaker. Blue keychain ring."
    }
  ],

  // Societies & Campus Events Radar
  societies: [
    {
      id: "soc-1",
      name: "Creative Computing Society (CCS)",
      shortName: "CCS TIET",
      category: "Technical / Coding",
      logoEmoji: "💻",
      description: "TIET's premier coding and software development society. Organizers of HackTU, CodeWars, and developer bootcamps.",
      recruitmentStatus: "Open (Round 2 Ongoing)",
      deadline: "2026-08-25",
      roles: ["Web Dev", "App Dev", "UI/UX Design", "Competitive Programming", "Corporate Relations"],
      instaHandle: "@ccstiet",
      registrationLink: "https://ccs-tiet.org/recruitments"
    },
    {
      id: "soc-2",
      name: "OWASP Student Chapter TIET",
      shortName: "OWASP TIET",
      category: "Cybersecurity & Web Dev",
      logoEmoji: "🛡️",
      description: "Dedicated to cybersecurity, CTFs, ethical hacking, and open source development.",
      recruitmentStatus: "Upcoming (Starts Monday)",
      deadline: "2026-08-29",
      roles: ["Cybersecurity / CTF", "Fullstack Dev", "Graphic Design", "Content & PR"],
      instaHandle: "@owasptiet",
      registrationLink: "https://owasptiet.com/apply"
    },
    {
      id: "soc-3",
      name: "Microsoft Learn Student Chapter (MLSC)",
      shortName: "MLSC TIET",
      category: "AI / Cloud & Tech",
      logoEmoji: "🚀",
      description: "Empowering developers through Azure workshops, Make4Thapar Hackathon, and AI/ML project cohorts.",
      recruitmentStatus: "Open (Round 1 Registrations)",
      deadline: "2026-08-26",
      roles: ["AI/ML Research", "Cloud & DevOps", "Event Management", "Sponsorships"],
      instaHandle: "@mlsctiet",
      registrationLink: "https://mlsctiet.com"
    },
    {
      id: "soc-4",
      name: "Frosh TIET",
      shortName: "FROSH",
      category: "Student Induction & Mega Events",
      logoEmoji: "🎉",
      description: "The official induction body of Thapar University responsible for Freshers week, Orientations, and flagship campus vibes.",
      recruitmentStatus: "Interviews Active",
      deadline: "2026-08-24",
      roles: ["Anchoring & Drama", "Stage & Production", "Logistics", "Photography & Video Editing"],
      instaHandle: "@froshtiet",
      registrationLink: "https://frosh-tiet.in"
    },
    {
      id: "soc-5",
      name: "EDC - Entrepreneurship Development Cell",
      shortName: "EDC TIET",
      category: "Startups & E-Summit",
      logoEmoji: "💡",
      description: "Incubating student startups, VC pitch competitions, and hosting North India's largest E-Summit.",
      recruitmentStatus: "Open",
      deadline: "2026-08-27",
      roles: ["Startup Incubator Mentors", "Marketing", "Sponsorship & PR"],
      instaHandle: "@edctiet",
      registrationLink: "https://edctiet.com"
    },
    {
      id: "soc-6",
      name: "Saturnalia & Urja Core Committees",
      shortName: "Fest Core",
      category: "Cultural & Sports Fest",
      logoEmoji: "🌟",
      description: "Organizing Saturnalia (North India's largest cultural fest) and Urja (Inter-college sports battle).",
      recruitmentStatus: "Call for Volunteers",
      deadline: "2026-09-02",
      roles: ["Celebrity Management", "Hospitality", "Security & Crowd Control", "Creative Decor"],
      instaHandle: "@saturnalia_tiet",
      registrationLink: "https://saturnalia-tiet.com"
    }
  ],

  // Anonymous Campus Feed & Placement / Hostel Advice
  feedPosts: [
    {
      id: "post-1",
      authorAlias: "TIET Senior 4th Year (Placed @ Microsoft)",
      branch: "COPC '26",
      tag: "Placement Prep",
      content: "For anyone sitting for placements in 7th sem: Don't stress too much over minor CGPA differences once you are above 8.0. Focus intensely on DSA (LeetCode Blind 75), OS concurrency questions, and 1 solid full-stack project where you actually understand the architecture. Also attend the mock interviews organized by CCS/MLSC.",
      timestamp: "3 hours ago",
      upvotes: 84,
      comments: [
        { author: "Hostel J Fresher", text: "How important is CP vs Dev for Day 1 companies?" },
        { author: "TIET Senior 4th Year", text: "CP gets your resume shortlisted and clears OT (Online Test). Dev is what makes you shine in technical rounds!" }
      ]
    },
    {
      id: "post-2",
      authorAlias: "Hostel J Resident",
      branch: "COE '28",
      tag: "Hostel Banter",
      content: "Can we all agree that Friday's Slow Cooked Dal Makhani and Naan at Hostel J mess is the only thing keeping our sanity intact before 8 AM Saturday labs?",
      timestamp: "5 hours ago",
      upvotes: 142,
      comments: [
        { author: "Hostel M Guy", text: "Hostel M mess would never 😭 we get yellow dal" },
        { author: "Hostel E Girl", text: "Girls hostel Friday brownie says hello 🍫" }
      ]
    },
    {
      id: "post-3",
      authorAlias: "MST Survivor",
      branch: "ENC '27",
      tag: "Academic Advice",
      content: "PSA for UMA010 (Maths-I): Do NOT ignore the tutorial sheets. 70% of the MST questions are direct variations of Tutorial #3 and #4. Past papers on ThaparPulse Vault have the full solutions.",
      timestamp: "1 day ago",
      upvotes: 98,
      comments: [
        { author: "Fresher 2026", text: "Saved my life, thank you!" }
      ]
    },
    {
      id: "post-4",
      authorAlias: "Night Owl",
      branch: "ME '27",
      tag: "Campus Life",
      content: "If you need a quiet spot to study past 11 PM with high-speed Wi-Fi and AC, Central Library 1st floor night reading section is open till 2 AM before exam week. Make sure to bring your TIET ID card.",
      timestamp: "2 days ago",
      upvotes: 56,
      comments: []
    }
  ],

  // Interactive Campus Poll System Data
  campusPolls: [
    {
      id: "poll-1",
      question: "Best late-night hangout spot after 10 PM exams?",
      category: "Campus Life",
      totalVotes: 312,
      options: [
        { id: "opt-a", label: "COS Nescafe & Rolls Nation", votes: 142 },
        { id: "opt-b", label: "Nirvana Food Court (Gate 2)", votes: 108 },
        { id: "opt-c", label: "Central Library 1st Floor", votes: 44 },
        { id: "opt-d", label: "Hostel Mess Midnight Chai", votes: 18 }
      ]
    },
    {
      id: "poll-2",
      question: "Which feature helped you most during MST week?",
      category: "Feedback",
      totalVotes: 248,
      options: [
        { id: "opt-a", label: "Pool A & Pool B Folder PYQs", votes: 129 },
        { id: "opt-b", label: "75% Attendance Safe Bunk Guard", votes: 67 },
        { id: "opt-c", label: "Batch-Synced Live Timetable", votes: 34 },
        { id: "opt-d", label: "Rajpura Cab Fare Splitter", votes: 18 }
      ]
    }
  ],

  // Thapar University Patiala Digital Map Coordinates & Buildings
  campusMapNodes: [
    {
      id: "map-gate1",
      name: "Main Gate 1 (Bhadson Road)",
      short: "Gate 1",
      category: "Food & Gate",
      x: 15, y: 78,
      color: "#EA4335",
      walkFromGate1: "0 min",
      walkFromCos: "6 min walk",
      timings: "Open 24×7 (ID Entry after 10 PM)",
      desc: "Primary TIET entrance on Bhadson Road. Direct access to auto stand, Jaggi Sweet Shop, and SBI/ATM."
    },
    {
      id: "map-jaggi",
      name: "Jaggi Sweet Shop & Fast Food",
      short: "Jaggi",
      category: "Food & Gate",
      x: 8, y: 86,
      color: "#FBBC04",
      walkFromGate1: "1 min",
      walkFromCos: "7 min walk",
      timings: "8:00 AM – 11:00 PM",
      desc: "Famous right outside Gate 1 for Patiala Lassi, Chole Kulche, and quick station cab pickups."
    },
    {
      id: "map-library",
      name: "Nava Nalanda Central Library",
      short: "Library",
      category: "Academics",
      x: 42, y: 55,
      color: "#4285F4",
      walkFromGate1: "5 min",
      walkFromCos: "2 min walk",
      timings: "8:00 AM – 2:00 AM (Exam weeks 24×7)",
      desc: "Glass-facade 4-floor academic library with silent reading pods, AC study halls, and research databases."
    },
    {
      id: "map-lp",
      name: "Lecture Complex (LP-101 to LP-108)",
      short: "LP Hall",
      category: "Academics",
      x: 56, y: 63,
      color: "#4285F4",
      walkFromGate1: "6 min",
      walkFromCos: "3 min walk",
      timings: "8:00 AM – 6:30 PM",
      desc: "High-capacity amphitheater lecture halls hosting 1st & 2nd year core Pool A/B lectures and MSTs."
    },
    {
      id: "map-tan",
      name: "TAN / B-Block (CSE & ECE Wing)",
      short: "TAN / B-Block",
      category: "Academics",
      x: 62, y: 47,
      color: "#4285F4",
      walkFromGate1: "7 min",
      walkFromCos: "4 min walk",
      timings: "8:00 AM – 7:00 PM",
      desc: "Houses CSED & ECED faculty cabins, high-spec computing labs, tutorial rooms, and seminar halls."
    },
    {
      id: "map-cblock",
      name: "C-Block & Engineering Drawing (ED) Halls",
      short: "C-Block",
      category: "Academics",
      x: 49, y: 74,
      color: "#34A853",
      walkFromGate1: "4 min",
      walkFromCos: "4 min walk",
      timings: "8:00 AM – 6:00 PM",
      desc: "Mechanical, Civil, and first-year Engineering Drawing studios, CAD labs, and workshops."
    },
    {
      id: "map-gblock",
      name: "G-Block Complex & Canteen",
      short: "G-Block",
      category: "Academics",
      x: 34, y: 67,
      color: "#34A853",
      walkFromGate1: "4 min",
      walkFromCos: "3 min walk",
      timings: "8:00 AM – 6:30 PM",
      desc: "Physics/Chemistry labs, tutorial classrooms, and the popular G-Block Fresh Juice & Sandwich Bar."
    },
    {
      id: "map-auditorium",
      name: "Main Auditorium & TSLAS",
      short: "Auditorium",
      category: "Academics",
      x: 27, y: 51,
      color: "#EA4335",
      walkFromGate1: "4 min",
      walkFromCos: "3 min walk",
      timings: "Events 9:00 AM – 9:00 PM",
      desc: "Venue for Frosh orientations, Saturnalia pro-shows, society recruitments, and TSLAS humanities block."
    },
    {
      id: "map-cos",
      name: "COS Complex (Center of Studies & Cafes)",
      short: "COS Complex",
      category: "Food & Gate",
      x: 52, y: 39,
      color: "#FBBC04",
      walkFromGate1: "7 min",
      walkFromCos: "0 min",
      timings: "9:00 AM – 1:00 AM",
      desc: "The beating heart of TIET evenings — Nescafe, Rolls Nation, Waffles, bookstore, stationary & lawns."
    },
    {
      id: "map-hostel-j",
      name: "Hostel J (Freshers Wing)",
      short: "Hostel J",
      category: "Hostels",
      x: 73, y: 32,
      color: "#34A853",
      walkFromGate1: "10 min",
      walkFromCos: "3 min walk",
      timings: "Mess + Night Canteen until 1:30 AM",
      desc: "Large freshman boys hostel with 4-courtyard layout, badminton courts, and night canteen."
    },
    {
      id: "map-hostel-m",
      name: "Hostel M & Hostel O (Sophomore Wing)",
      short: "Hostel M",
      category: "Hostels",
      x: 84, y: 26,
      color: "#34A853",
      walkFromGate1: "12 min",
      walkFromCos: "5 min walk",
      timings: "24×7 Resident Access",
      desc: "High-rise twin blocks with elevator access, AC rooms, gym room, and quick cycle path to TAN."
    },
    {
      id: "map-hostel-h",
      name: "Hostel H (Senior Wing)",
      short: "Hostel H",
      category: "Hostels",
      x: 68, y: 21,
      color: "#4285F4",
      walkFromGate1: "11 min",
      walkFromCos: "4 min walk",
      timings: "24×7 Resident Access",
      desc: "Classic red-brick quadrangle close to COS and Nirvana exit for upper-year engineering students."
    },
    {
      id: "map-hostel-e",
      name: "Hostel E, G & FRF (Girls Complex)",
      short: "Hostel E / FRF",
      category: "Hostels",
      x: 24, y: 28,
      color: "#EA4335",
      walkFromGate1: "8 min",
      walkFromCos: "4 min walk",
      timings: "Secure Entry · Shuttle Loop",
      desc: "Gated girls residential zone with private gym, mess hall, evening shuttle service, and close access to Library."
    },
    {
      id: "map-nirvana",
      name: "Nirvana Food Court & Gate 2",
      short: "Nirvana / Gate 2",
      category: "Food & Gate",
      x: 88, y: 52,
      color: "#FBBC04",
      walkFromGate1: "13 min",
      walkFromCos: "5 min walk",
      timings: "11:00 AM – 2:30 AM",
      desc: "TIET's late-night food alley & PG Hostel exit. Hotspots for rolls, shawarma, chai, and Elante cabs."
    }
  ],

  // Builders & Resource Curators (Code Developers + Resource Contributors)
  teamMembers: [
    {
      id: "tm-abhijit",
      name: "Abhijit Tathgir",
      role: "Creator · Systems & Particle Architecture",
      track: "code",
      wing: "Core Engineering",
      badge: "CODE LEAD",
      color: "#4285F4",
      rollHint: "TIET Patiala · CSE '30",
      contrib: "Architected the single-page campus OS, particle canvas morph engine, timetable parser, and @thapar.edu Google OAuth gateway."
    },
    {
      id: "tm-aniket",
      name: "Aniket Sharma",
      role: "Pool A & B Vault Maintainer",
      track: "resources",
      wing: "PYQ & Notes Archive",
      badge: "RESOURCE LEAD",
      color: "#34A853",
      rollHint: "COE '24 Topper",
      contrib: "Organized 50+ solved MST/EST papers, Pool A/B lecture PPTs, tutorial solutions, and formula sheets."
    },
    {
      id: "tm-simran",
      name: "Simran Kaur",
      role: "Hostel Mess & Cab Safety Coordinator",
      track: "resources",
      wing: "Campus Logistics",
      badge: "RESOURCES",
      color: "#EA4335",
      rollHint: "Hostel E · ECE '27",
      contrib: "Verified weekly Mon–Sun menus across Hostels J/M/H/E, Female-Only Cab Pool workflow, and COS/Nirvana directory."
    },
    {
      id: "tm-rohan",
      name: "Rohan Singla",
      role: "Timetable JSON & Batch Allocator",
      track: "code",
      wing: "Schedule Engine",
      badge: "CODE & DATA",
      color: "#FBBC04",
      rollHint: "COPC '27",
      contrib: "Built 502-batch timetable cross-matching across LP, TAN, C-Block & G-Block slots with zero-refresh filtering."
    },
    {
      id: "tm-kabir",
      name: "Kabir Malhotra",
      role: "UX Motion, Dark Theme & Map Vectorizer",
      track: "code",
      wing: "Frontend Craft",
      badge: "UI & MOTION",
      color: "#4285F4",
      rollHint: "ENC '28",
      contrib: "Crafted interactive vector campus coordinates, sticky horizontal cards, CGPA simulator, and mobile bottom dock."
    },
    {
      id: "tm-ananya",
      name: "Ananya Gupta",
      role: "Placements, Societies & Poll Moderator",
      track: "resources",
      wing: "Community & Fests",
      badge: "CURATOR",
      color: "#34A853",
      rollHint: "COPC '26",
      contrib: "Curated senior placement threads, CCS/OWASP/MLSC/Frosh timelines, and Saturnalia/Urja recruitment trackers."
    }
  ],

  // Roadmaps & Future Decisions
  roadmapItems: [
    {
      phase: "PHASE 01 · LIVE EXTENSION",
      title: "Webkiosk One-Click Auto-Sync",
      tag: "Planned Q2 2026",
      color: "#4285F4",
      desc: "Browser helper extension that reads your live TIET Webkiosk attendance ledger & exam grades locally without storing passwords."
    },
    {
      phase: "PHASE 02 · SMART VAULT",
      title: "AI PYQ Step Solver & Quiz Prep",
      tag: "In Research",
      color: "#EA4335",
      desc: "Interactive formula sheets inside Pool A & B folders that walk through Uma010 tutorials and MST derivations step by step."
    },
    {
      phase: "PHASE 03 · CAMPUS GRID",
      title: "Live Room Vacancy & Indoor Walking Paths",
      tag: "Roadmap 2027",
      color: "#34A853",
      desc: "Real-time empty room finder between lectures across LP, TAN, and C-Block paired with GPS campus navigation."
    }
  ]
};

// Export to window for vanilla JS access
window.THAPAR_DATA = THAPAR_DATA;
