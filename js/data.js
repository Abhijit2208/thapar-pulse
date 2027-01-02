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

    if (admYear >= 2026) { semester = 1; yearName = "1st Year (Freshers)"; }
    else if (admYear === 2025) { semester = 3; yearName = "2nd Year (Sophomores)"; }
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
      group: "2C11",
      branch: "Computer Science & Engineering (COPC)",
      semester: 4,
      fatherName: "Rajesh Sharma",
      applicationNo: "BE/BTECH/2024/101890"
    },
    "102103890": {
      name: "Kabir Malhotra",
      emails: ["kabir.malhotra@thapar.edu", "kabirmalhotra@thapar.edu", "102103890@thapar.edu"],
      group: "4A11",
      branch: "Computer Engineering (COE)",
      semester: 8,
      fatherName: "Sanjay Malhotra",
      applicationNo: "BE/BTECH/2021/098124"
    },
    "102315022": {
      name: "Simran Kaur",
      emails: ["simran.kaur@thapar.edu", "simrankaur@thapar.edu", "102315022@thapar.edu"],
      group: "3C15",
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

  // Rideshare Cab Pool Listings (Example templates — click any card to post your own)
  rideshares: [
    {
      id: "ride-1",
      isExample: true,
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
      isExample: true,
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
      isExample: true,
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
      isExample: true,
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
      subject: "Design & Analysis of Algorithms",
      pool: "2nd Year",
      category: "PYQs",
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
      subject: "Operating Systems",
      pool: "2nd Year",
      category: "Lectures",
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
      subject: "Object-Oriented Programming",
      pool: "2nd Year",
      category: "Assignments",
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
      subject: "Calculus for Engineers",
      pool: "Pool A",
      category: "PYQs",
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
      subject: "Electrical & Electronic Engineering",
      pool: "Pool A",
      category: "Lectures",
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
      subject: "Discrete Mathematical Structures",
      pool: "2nd Year",
      category: "PYQs",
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

  // Campus Marketplace & Lost & Found (Example templates — click any card to post your own)
  marketplaceItems: [
    {
      id: "item-1",
      isExample: true,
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
      isExample: true,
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
      isExample: true,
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
      isExample: true,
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
      isExample: true,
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

  // Lost & Found Items (Example templates — click any card to post your own)
  lostAndFound: [
    {
      id: "lf-1",
      isExample: true,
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
      isExample: true,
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
      isExample: true,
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

  // Geographic bounding box of TIET Patiala (matching official campus layout)
  campusMapGeoBounds: {
    north: 30.3580,
    south: 30.3502,
    west: 76.3586,
    east: 76.3738,
    centerLat: 30.3541,
    centerLng: 76.3662
  },

  // Campus Road Intersections for shortest-path walking navigation (coords 0..100 matching full TIET reference map)
  campusRoadNodes: [
    { id: 'r-gate-main', x: 91.5, y: 95.5, label: 'Main Gate (Bhadson Rd)' },
    { id: 'r-parking', x: 85.8, y: 90.0, label: 'Main Entrance & Parking' },
    { id: 'r-audi-s', x: 75.5, y: 96.5, label: 'Auditorium South Road' },
    { id: 'r-guest-s', x: 66.5, y: 96.5, label: 'Guest House & SBOP Junction' },
    { id: 'r-q-s', x: 55.5, y: 96.5, label: 'Q-Hostel South Road' },
    { id: 'r-pg-s', x: 45.8, y: 96.5, label: 'PG-Hostel South Road' },
    { id: 'r-ab-s', x: 34.5, y: 96.5, label: 'A & B Hostel Avenue' },
    { id: 'r-cd-s', x: 16.5, y: 96.5, label: 'C, O & D Hostel Avenue' },
    { id: 'r-d-w', x: 7.8, y: 96.5, label: 'D-Hostel West Corner' },
    { id: 'r-mh-turn', x: 14.5, y: 60.5, label: 'M-Hostel / Track Avenue' },
    { id: 'r-mh-w', x: 7.8, y: 60.5, label: 'M-Hostel West Corner' },
    { id: 'r-fr-spine', x: 13.6, y: 46.5, label: 'FR Residences & Track Spine' },
    { id: 'r-nw-top', x: 13.0, y: 14.5, label: 'North-West Field Road' },
    { id: 'r-cos-w', x: 26.8, y: 60.5, label: 'OAT & COS Junction' },
    { id: 'r-jh-n', x: 31.8, y: 60.5, label: 'J-Hostel Avenue' },
    { id: 'r-jh-s', x: 32.0, y: 81.2, label: 'J/H/A/B Connector' },
    { id: 'r-fete-s', x: 41.2, y: 60.5, label: 'Fete Area & H-Hostel Junction' },
    { id: 'r-k-top', x: 41.2, y: 13.5, label: 'K Hostel & Cricket Corner' },
    { id: 'r-sports-n', x: 41.2, y: 37.5, label: 'Tennis Court Avenue' },
    { id: 'r-eg-w', x: 49.8, y: 60.5, label: 'Sports Complex / Nirvana Gate' },
    { id: 'r-kravings', x: 55.5, y: 60.5, label: 'Kravings & Nirvana Plaza' },
    { id: 'r-eg-mid', x: 55.5, y: 46.0, label: 'E, G, I & N Hostel Road' },
    { id: 'r-l-top', x: 49.8, y: 13.5, label: 'L Hostel North Spine' },
    { id: 'r-staff-c', x: 59.8, y: 14.5, label: 'Polytechnic & Staff Circle' },
    { id: 'r-staff-j', x: 64.5, y: 27.5, label: 'Staff Quarters & Health Centre' },
    { id: 'r-staff-ne', x: 79.8, y: 20.5, label: 'East Staff Quarters Loop' },
    { id: 'r-tslas-w', x: 80.5, y: 36.5, label: 'TSLAS West Approach' },
    { id: 'r-tslas-e', x: 91.5, y: 31.0, label: 'Bhadson Road (North-East)' },
    { id: 'r-tan-n', x: 63.0, y: 60.5, label: 'TAN & LP 101-103 Avenue' },
    { id: 'r-lib-j', x: 72.2, y: 60.5, label: 'Library Roundabout' },
    { id: 'r-csed-n', x: 72.5, y: 38.0, label: 'CSED & Dean Office Road' },
    { id: 'r-work-e', x: 83.2, y: 60.5, label: 'Workshop & East Academic Road' },
    { id: 'r-bblock-m', x: 72.2, y: 74.5, label: 'B/C/D Academic Corridor' },
    { id: 'r-dir-s', x: 81.8, y: 81.0, label: 'Directorate & F/E/H Loop' },
    { id: 'r-nirv-s', x: 62.5, y: 82.0, label: 'Nirvana East / Q-Hostel Link' }
  ],

  campusRoadEdges: [
    ['r-d-w', 'r-mh-w'], ['r-mh-w', 'r-mh-turn'], ['r-mh-turn', 'r-fr-spine'], ['r-fr-spine', 'r-nw-top'],
    ['r-d-w', 'r-cd-s'], ['r-cd-s', 'r-ab-s'], ['r-ab-s', 'r-jh-s'], ['r-jh-s', 'r-jh-n'],
    ['r-ab-s', 'r-pg-s'], ['r-pg-s', 'r-q-s'], ['r-q-s', 'r-guest-s'], ['r-guest-s', 'r-audi-s'],
    ['r-audi-s', 'r-parking'], ['r-parking', 'r-gate-main'], ['r-gate-main', 'r-work-e'], ['r-work-e', 'r-tslas-e'],
    ['r-mh-turn', 'r-cos-w'], ['r-cos-w', 'r-jh-n'], ['r-jh-n', 'r-fete-s'], ['r-fete-s', 'r-eg-w'],
    ['r-eg-w', 'r-kravings'], ['r-kravings', 'r-tan-n'], ['r-tan-n', 'r-lib-j'], ['r-lib-j', 'r-work-e'],
    ['r-fete-s', 'r-sports-n'], ['r-sports-n', 'r-k-top'], ['r-k-top', 'r-l-top'], ['r-l-top', 'r-staff-c'],
    ['r-eg-w', 'r-eg-mid'], ['r-eg-mid', 'r-kravings'], ['r-eg-mid', 'r-l-top'],
    ['r-staff-c', 'r-staff-j'], ['r-staff-j', 'r-staff-ne'], ['r-staff-ne', 'r-tslas-w'],
    ['r-tslas-w', 'r-tslas-e'], ['r-staff-j', 'r-csed-n'], ['r-csed-n', 'r-lib-j'],
    ['r-csed-n', 'r-tslas-w'], ['r-tan-n', 'r-nirv-s'], ['r-nirv-s', 'r-q-s'],
    ['r-lib-j', 'r-bblock-m'], ['r-bblock-m', 'r-audi-s'], ['r-bblock-m', 'r-dir-s'],
    ['r-work-e', 'r-dir-s'], ['r-dir-s', 'r-parking'], ['r-l-top', 'r-staff-j']
  ],

  // Complete 3D TIET Patiala Campus Model Buildings (matched 1:1 to full official campus layout)
  campusMapNodes: [
    // --- WEST & SPORTS FIELDS / PARKS ---
    {
      id: "map-nw-ground",
      name: "Main Playing Field (North-West)",
      short: "Playing Field",
      aliases: "football field soccer hockey west ground",
      category: "Sports & Parks",
      x: 22.0, y: 24.8, w: 17.5, d: 16.5, h: 2.5,
      color: "#35b46e", roofColor: "#289157", shape: "rect",
      roadNode: "r-nw-top",
      walkFromGate1: "11 min", walkFromCos: "3 min",
      timings: "5:30 AM – 8:30 PM",
      desc: "Large north-western turf playing field adjacent to Cricket Field and Synthetic Track."
    },
    {
      id: "map-track",
      name: "Synthetic Athletics Track",
      short: "Synthetic Track",
      aliases: "track stadium athletics running jogging 400m",
      category: "Sports & Parks",
      x: 19.2, y: 46.2, w: 7.4, d: 21.0, h: 4.5,
      color: "#d93d5d", roofColor: "#b52f4b", shape: "oval",
      roadNode: "r-fr-spine",
      walkFromGate1: "9 min", walkFromCos: "1 min",
      timings: "5:30 AM – 9:30 PM",
      desc: "400m crimson Synthetic Athletics Track with green infield beside OAT & FR Hostels."
    },
    {
      id: "map-oat",
      name: "Open Air Theatre (OAT)",
      short: "OAT",
      aliases: "oat open air theatre amphitheatre stage concert fest",
      category: "Sports & Parks",
      x: 25.8, y: 44.5, w: 4.8, d: 6.5, h: 14,
      color: "#8f5ec2", roofColor: "#7145a1", shape: "oval",
      roadNode: "r-cos-w",
      walkFromGate1: "8 min", walkFromCos: "1 min",
      timings: "Open 24×7 · Events till 10 PM",
      desc: "Purple stepped Open Air Theatre amphitheatre overlooking COS & Synthetic Track."
    },
    {
      id: "map-cos",
      name: "COS (Center of Studies Market)",
      short: "COS",
      aliases: "center of studies nescafe rolls nation bakery food market shops",
      category: "Food & Gate",
      x: 26.8, y: 50.8, w: 4.2, d: 4.6, h: 16,
      color: "#9b6bc7", roofColor: "#7e50a8", shape: "oval",
      roadNode: "r-cos-w",
      walkFromGate1: "7 min", walkFromCos: "0 min",
      timings: "8:30 AM – 1:00 AM",
      desc: "Hub of campus eateries, cafes, Nescafe, Rolls Nation, stationery, and late-night hangouts."
    },
    {
      id: "map-ground",
      name: "COS Central Ground",
      short: "Ground",
      aliases: "central ground lawn cos grass field",
      category: "Sports & Parks",
      x: 31.8, y: 50.5, w: 5.8, d: 11.5, h: 2.2,
      color: "#3ac26d", roofColor: "#2ba358", shape: "rect",
      roadNode: "r-jh-n",
      walkFromGate1: "7 min", walkFromCos: "1 min",
      timings: "Open All Day",
      desc: "Green lawn ground between COS/OAT and the Fete Area right north of J-Hostel."
    },
    {
      id: "map-fete",
      name: "Fete Area",
      short: "Fete Area",
      aliases: "fete lawn saturnalia fest stalls events",
      category: "Sports & Parks",
      x: 37.5, y: 50.5, w: 5.8, d: 11.5, h: 2.2,
      color: "#6ce052", roofColor: "#50be39", shape: "rect",
      roadNode: "r-fete-s",
      walkFromGate1: "7 min", walkFromCos: "2 min",
      timings: "Open All Day · Fest Venue",
      desc: "Lime-green festival lawn hosting Saturnalia stalls, Frosh fetes & society carnivals."
    },
    {
      id: "map-cricket",
      name: "TIET Cricket Field",
      short: "Cricket Field",
      aliases: "cricket stadium pitch field",
      category: "Sports & Parks",
      x: 35.0, y: 26.5, w: 12.2, d: 18.2, h: 2.5,
      color: "#43c474", roofColor: "#2ea05a", shape: "circle",
      roadNode: "r-k-top",
      walkFromGate1: "9 min", walkFromCos: "3 min",
      timings: "6:00 AM – 8:30 PM",
      desc: "Full-size circular Cricket Field south of K Hostel with central turf pitch."
    },
    {
      id: "map-tennis",
      name: "Lawn Tennis Courts",
      short: "Tennis Court",
      aliases: "tennis court badminton outdoor",
      category: "Sports & Parks",
      x: 39.8, y: 39.0, w: 4.0, d: 9.0, h: 3.0,
      color: "#38c09f", roofColor: "#27997e", shape: "rect",
      roadNode: "r-sports-n",
      walkFromGate1: "8 min", walkFromCos: "3 min",
      timings: "6:00 AM – 9:00 PM",
      desc: "Three synthetic tennis courts along Tennis Court Avenue next to Sports Complex."
    },
    {
      id: "map-sports-complex",
      name: "Sports Complex & Swimming Pool",
      short: "Sports Complex",
      aliases: "sports complex gym indoor badminton basketball swimming pool",
      category: "Sports & Parks",
      x: 45.8, y: 42.8, w: 6.5, d: 14.5, h: 12,
      color: "#31b89f", roofColor: "#22917d", shape: "rect",
      roadNode: "r-eg-w",
      walkFromGate1: "7 min", walkFromCos: "3 min",
      timings: "6:00 AM – 9:30 PM",
      desc: "Indoor Sports Complex with swimming pool, basketball, squash, and fitness courts."
    },
    {
      id: "map-nirvana",
      name: "Nirvana Park & Duck Pond",
      short: "Nirvana Park",
      aliases: "nirvana garden lake duck pond park trails",
      category: "Sports & Parks",
      x: 50.8, y: 74.8, w: 14.8, d: 19.5, h: 2.5,
      color: "#2ea86f", roofColor: "#238a59", shape: "park",
      roadNode: "r-kravings",
      walkFromGate1: "4 min", walkFromCos: "3 min",
      timings: "Open Dawn – Late Night",
      desc: "TIET's iconic central garden featuring curved walking trails, pond, lawns & benches."
    },
    {
      id: "map-sbop",
      name: "SBOP Lawns",
      short: "SBOP Lawns",
      aliases: "sbop lawn park state bank event",
      category: "Sports & Parks",
      x: 70.6, y: 90.0, w: 5.0, d: 9.5, h: 2.2,
      color: "#3bc46c", roofColor: "#2ba155", shape: "rect",
      roadNode: "r-guest-s",
      walkFromGate1: "3 min", walkFromCos: "6 min",
      timings: "Open All Day",
      desc: "Open landscaped lawns beside Guest House and Main Auditorium."
    },

    // --- FACULTY RESIDENCES (FR A–G) ---
    {
      id: "map-fr-g",
      name: "Faculty Residence G (FRG)",
      short: "FRG",
      aliases: "frg fr hostel residence west",
      category: "Hostels",
      x: 7.2, y: 31.8, w: 2.8, d: 4.8, h: 22,
      color: "#2f648e", roofColor: "#214b6d", shape: "rect",
      roadNode: "r-fr-spine",
      walkFromGate1: "12 min", walkFromCos: "3 min",
      timings: "Residential Campus",
      desc: "FRG residential wing at the western edge of campus."
    },
    {
      id: "map-fr-f",
      name: "Faculty Residence F (FRF)",
      short: "FRF",
      aliases: "frf fr hostel residence west",
      category: "Hostels",
      x: 7.0, y: 39.2, w: 2.8, d: 4.8, h: 22,
      color: "#2f648e", roofColor: "#214b6d", shape: "rect",
      roadNode: "r-fr-spine",
      walkFromGate1: "12 min", walkFromCos: "3 min",
      timings: "Residential Campus",
      desc: "FRF residential wing just south of FRG."
    },
    {
      id: "map-fr-e",
      name: "Faculty Residence E (FRE)",
      short: "FRE",
      aliases: "fre fr faculty quarters",
      category: "Hostels",
      x: 11.4, y: 32.8, w: 2.4, d: 4.2, h: 18,
      color: "#e6b856", roofColor: "#c49635", shape: "rect",
      roadNode: "r-fr-spine",
      walkFromGate1: "11 min", walkFromCos: "2 min",
      timings: "Residential Campus",
      desc: "FRE block lining the Synthetic Track west avenue."
    },
    {
      id: "map-fr-d",
      name: "Faculty Residence D (FRD)",
      short: "FRD",
      aliases: "frd fr faculty quarters",
      category: "Hostels",
      x: 11.4, y: 40.2, w: 2.4, d: 4.2, h: 18,
      color: "#e6b856", roofColor: "#c49635", shape: "rect",
      roadNode: "r-fr-spine",
      walkFromGate1: "11 min", walkFromCos: "2 min",
      timings: "Residential Campus",
      desc: "FRD residential block directly opposite the Synthetic Track."
    },
    {
      id: "map-fr-c",
      name: "Faculty Residence C (FRC)",
      short: "FRC",
      aliases: "frc fr faculty quarters",
      category: "Hostels",
      x: 11.4, y: 49.4, w: 2.4, d: 2.8, h: 16,
      color: "#e6b856", roofColor: "#c49635", shape: "rect",
      roadNode: "r-fr-spine",
      walkFromGate1: "11 min", walkFromCos: "2 min",
      timings: "Residential Campus",
      desc: "FRC residential wing in the western FR cluster."
    },
    {
      id: "map-fr-b",
      name: "Faculty Residence B (FRB)",
      short: "FRB",
      aliases: "frb fr faculty quarters",
      category: "Hostels",
      x: 11.4, y: 52.9, w: 2.4, d: 2.8, h: 16,
      color: "#e6b856", roofColor: "#c49635", shape: "rect",
      roadNode: "r-fr-spine",
      walkFromGate1: "11 min", walkFromCos: "2 min",
      timings: "Residential Campus",
      desc: "FRB residential wing between FRC and FRA."
    },
    {
      id: "map-fr-a",
      name: "Faculty Residence A (FRA)",
      short: "FRA",
      aliases: "fra fr faculty quarters",
      category: "Hostels",
      x: 11.4, y: 56.4, w: 2.4, d: 2.8, h: 16,
      color: "#e6b856", roofColor: "#c49635", shape: "rect",
      roadNode: "r-mh-turn",
      walkFromGate1: "11 min", walkFromCos: "2 min",
      timings: "Residential Campus",
      desc: "FRA residential block just north of M-Hostel avenue."
    },

    // --- NORTH SECTOR (HOSTELS K/L, POLYTECHNIC, STAFF, HEALTH CENTRE, TSLAS) ---
    {
      id: "map-hostel-k",
      name: "K Hostel (North)",
      short: "K Hostel",
      aliases: "hostel k north",
      category: "Hostels",
      x: 36.0, y: 8.6, w: 7.8, d: 7.4, h: 26,
      color: "#2f648e", roofColor: "#214b6d", shape: "rect",
      roadNode: "r-k-top",
      walkFromGate1: "11 min", walkFromCos: "5 min",
      timings: "24×7 Resident Access",
      desc: "Northern residential boys hostel directly above the Cricket Field."
    },
    {
      id: "map-hostel-l",
      name: "L Hostel (North)",
      short: "L Hostel",
      aliases: "hostel l north courtyard",
      category: "Hostels",
      x: 52.8, y: 8.4, w: 4.8, d: 7.6, h: 26,
      color: "#2f648e", roofColor: "#214b6d", shape: "u-quad",
      roadNode: "r-l-top",
      walkFromGate1: "10 min", walkFromCos: "5 min",
      timings: "24×7 Resident Access",
      desc: "Courtyard U-shaped boys hostel along the northern perimeter beside Polytechnic."
    },
    {
      id: "map-polytechnic",
      name: "Thapar Polytechnic College",
      short: "Polytechnic",
      aliases: "polytechnic college north diploma",
      category: "Academics",
      x: 59.5, y: 7.6, w: 4.8, d: 5.8, h: 22,
      color: "#6a4747", roofColor: "#4f3434", shape: "rect",
      roadNode: "r-staff-c",
      walkFromGate1: "9 min", walkFromCos: "6 min",
      timings: "8:30 AM – 5:30 PM",
      desc: "Thapar Polytechnic College building situated between L Hostel and Staff Quarters."
    },
    {
      id: "map-staff",
      name: "Faculty Staff Quarters",
      short: "Staff Quarters",
      aliases: "staff quarters faculty housing colony north",
      category: "Admin & Medical",
      x: 63.5, y: 20.5, w: 6.8, d: 6.2, h: 14,
      color: "#e6a44e", roofColor: "#c48431", shape: "rect",
      roadNode: "r-staff-j",
      walkFromGate1: "8 min", walkFromCos: "6 min",
      timings: "Residential Zone",
      desc: "Faculty and staff residential colony across the northern-east green belt."
    },
    {
      id: "map-medical",
      name: "TIET Health Centre (+)",
      short: "Health Centre",
      aliases: "medical dispensary doctor hospital clinic health center ambulance",
      category: "Admin & Medical",
      x: 68.0, y: 32.2, w: 3.4, d: 3.4, h: 16,
      color: "#f2ece1", roofColor: "#cfc6b8", shape: "medical",
      roadNode: "r-staff-j",
      walkFromGate1: "7 min", walkFromCos: "5 min",
      timings: "Open 24×7 Medical Duty",
      desc: "Campus Medical Dispensary (+) with doctors on duty and 24×7 ambulance support."
    },
    {
      id: "map-tslas",
      name: "TSLAS (Liberal Arts & Sciences)",
      short: "TSLAS",
      aliases: "thapar school liberal arts sciences",
      category: "Academics",
      x: 87.2, y: 29.0, w: 7.5, d: 11.5, h: 28,
      color: "#6b4747", roofColor: "#4f3232", shape: "tslas",
      roadNode: "r-tslas-w",
      walkFromGate1: "7 min", walkFromCos: "8 min",
      timings: "8:30 AM – 6:30 PM",
      desc: "Thapar School of Liberal Arts & Sciences multi-wing building in the north-east."
    },

    // --- CENTRAL GIRLS HOSTELS (SPLIT INDIVIDUALLY) ---
    {
      id: "map-hostel-e",
      name: "E & G Hostel Complex (Girls)",
      short: "E & G Hostel",
      aliases: "hostel e g girls central",
      category: "Hostels",
      x: 52.0, y: 47.2, w: 4.8, d: 16.0, h: 28,
      color: "#cf5078", roofColor: "#a8385c", shape: "eg-twin",
      roadNode: "r-eg-mid",
      walkFromGate1: "7 min", walkFromCos: "3 min",
      timings: "Secure Entry · 24×7",
      desc: "Twin courtyard girls hostel wings (E-Hostel north & G-Hostel south) beside Sports Complex."
    },
    {
      id: "map-hostel-i",
      name: "I Hostel (Girls)",
      short: "I Hostel",
      aliases: "hostel i girls central",
      category: "Hostels",
      x: 58.6, y: 41.2, w: 4.2, d: 7.5, h: 28,
      color: "#cf5078", roofColor: "#a8385c", shape: "rect",
      roadNode: "r-eg-mid",
      walkFromGate1: "6 min", walkFromCos: "4 min",
      timings: "Secure Entry · 24×7",
      desc: "I-Hostel Girls wing east of E & G Hostel and close to CSED & Health Centre."
    },
    {
      id: "map-hostel-n",
      name: "N Hostel (Girls)",
      short: "N Hostel",
      aliases: "hostel n girls central",
      category: "Hostels",
      x: 58.5, y: 52.8, w: 4.5, d: 6.2, h: 28,
      color: "#cf5078", roofColor: "#a8385c", shape: "rect",
      roadNode: "r-kravings",
      walkFromGate1: "6 min", walkFromCos: "4 min",
      timings: "Secure Entry · 24×7",
      desc: "N-Hostel Girls wing opposite Kravings, Nirvana Park and TAN."
    },

    // --- EAST ACADEMIC CORE (SEPARATED EXACT POLYGONS) ---
    {
      id: "map-csed",
      name: "CSED (Computer Science & Engg)",
      short: "CSED",
      aliases: "csed cse block computer science labs",
      category: "Academics",
      x: 69.2, y: 48.0, w: 7.8, d: 11.8, h: 36,
      color: "#de5a39", roofColor: "#b84023", shape: "csed",
      roadNode: "r-csed-n",
      walkFromGate1: "5 min", walkFromCos: "6 min",
      timings: "8:00 AM – 7:00 PM",
      desc: "Flagship Computer Science & Engineering wedge block housing AI/Systems labs & faculty."
    },
    {
      id: "map-dean",
      name: "Dean Office (DoAA)",
      short: "Dean Office",
      aliases: "doaa dean academic office admin",
      category: "Admin & Medical",
      x: 77.0, y: 45.8, w: 7.2, d: 5.2, h: 24,
      color: "#e05e3e", roofColor: "#b84326", shape: "dean",
      roadNode: "r-csed-n",
      walkFromGate1: "5 min", walkFromCos: "6 min",
      timings: "9:00 AM – 5:30 PM",
      desc: "Dean of Academic Affairs (DoAA), academic records & administrative wing east of CSED."
    },
    {
      id: "map-lp",
      name: "Lecture Complex (LP 101–103)",
      short: "LP 101-103",
      aliases: "lecture theatre hall lt lp101 lp102 lp103",
      category: "Academics",
      x: 67.2, y: 57.2, w: 6.4, d: 5.2, h: 26,
      color: "#e3684b", roofColor: "#bf482d", shape: "lp",
      roadNode: "r-tan-n",
      walkFromGate1: "4 min", walkFromCos: "5 min",
      timings: "8:00 AM – 6:30 PM",
      desc: "Tiered Lecture Pavilion auditoriums (LP-101 to LP-103) adjacent to Library & TAN."
    },
    {
      id: "map-library",
      name: "Nava Nalanda Central Library",
      short: "Library",
      aliases: "nalanda reading hall central library books",
      category: "Academics",
      x: 72.4, y: 57.0, w: 5.8, d: 6.0, h: 32,
      color: "#d95d39", roofColor: "#b54223", shape: "library",
      roadNode: "r-lib-j",
      walkFromGate1: "4 min", walkFromCos: "5 min",
      timings: "8:00 AM – 2:00 AM (24×7 Exam Weeks)",
      desc: "Multi-floor central library with glass skylight, silent reading pods & digital stacks."
    },
    {
      id: "map-workshop",
      name: "Central Engineering Workshop",
      short: "Workshop",
      aliases: "manufacturing welding carpentry workshop lab",
      category: "Academics",
      x: 80.6, y: 57.8, w: 8.6, d: 4.6, h: 18,
      color: "#d1c5b6", roofColor: "#ad9f8e", shape: "rect",
      roadNode: "r-work-e",
      walkFromGate1: "4 min", walkFromCos: "7 min",
      timings: "8:00 AM – 5:30 PM",
      desc: "Manufacturing Processes (UES102) machine shop, carpentry, foundry & CNC labs."
    },
    {
      id: "map-tan",
      name: "TAN Building",
      short: "TAN",
      aliases: "tan block t101 t102 t103 tutorials classes",
      category: "Academics",
      x: 62.5, y: 67.2, w: 4.6, d: 6.6, h: 32,
      color: "#b7bcb9", roofColor: "#909692", shape: "tan",
      roadNode: "r-tan-n",
      walkFromGate1: "4 min", walkFromCos: "4 min",
      timings: "8:00 AM – 7:00 PM",
      desc: "Multi-storey academic complex hosting lectures, tutorials & CS labs east of Nirvana Park."
    },
    {
      id: "map-gblock",
      name: "G-Block Complex & Canteen",
      short: "G Block",
      aliases: "g block g101 physics chemistry lab juice",
      category: "Academics",
      x: 67.8, y: 67.5, w: 5.2, d: 5.4, h: 24,
      color: "#c5cbc7", roofColor: "#9ba39e", shape: "gblock",
      roadNode: "r-tan-n",
      walkFromGate1: "4 min", walkFromCos: "5 min",
      timings: "8:00 AM – 6:30 PM",
      desc: "Physics & Chemistry laboratories, classrooms, and the G-Block juice/snack counter."
    },
    {
      id: "map-bblock",
      name: "B-Block Wing",
      short: "B Block",
      aliases: "b block b101 b201 ee ece",
      category: "Academics",
      x: 76.2, y: 64.5, w: 7.4, d: 4.2, h: 24,
      color: "#cfd6d1", roofColor: "#a1aba4", shape: "rect",
      roadNode: "r-bblock-m",
      walkFromGate1: "3 min", walkFromCos: "6 min",
      timings: "8:00 AM – 6:00 PM",
      desc: "B-Block engineering lecture & electrical/ECE corridor directly south of Library."
    },
    {
      id: "map-cblock",
      name: "C-Block & ED Labs",
      short: "C Block",
      aliases: "c block c101 ed engineering drawing",
      category: "Academics",
      x: 76.0, y: 71.8, w: 7.2, d: 4.0, h: 22,
      color: "#a7c1b1", roofColor: "#839e8d", shape: "rect",
      roadNode: "r-bblock-m",
      walkFromGate1: "3 min", walkFromCos: "6 min",
      timings: "8:00 AM – 6:00 PM",
      desc: "C-Block CAD, Engineering Drawing (UES101) & Mechanical design studios."
    },
    {
      id: "map-dblock",
      name: "D-Block Wing",
      short: "D Block",
      aliases: "d block civil mechanical",
      category: "Academics",
      x: 76.0, y: 78.6, w: 7.2, d: 4.0, h: 22,
      color: "#a7c1b1", roofColor: "#839e8d", shape: "rect",
      roadNode: "r-bblock-m",
      walkFromGate1: "2 min", walkFromCos: "7 min",
      timings: "8:00 AM – 6:00 PM",
      desc: "Civil & Mechanical engineering laboratories connected via the central spine."
    },
    {
      id: "map-fblock",
      name: "F-Block Wing",
      short: "F Block",
      aliases: "f block chemical biotech",
      category: "Academics",
      x: 85.4, y: 69.0, w: 4.8, d: 6.2, h: 22,
      color: "#99b9a6", roofColor: "#759482", shape: "courtyard",
      roadNode: "r-dir-s",
      walkFromGate1: "2 min", walkFromCos: "7 min",
      timings: "8:00 AM – 6:00 PM",
      desc: "Chemical Engineering & Biotechnology lab wing overlooking east lawns."
    },
    {
      id: "map-eblock",
      name: "E-Block Wing",
      short: "E Block",
      aliases: "e block electronics instr",
      category: "Academics",
      x: 85.4, y: 78.5, w: 4.8, d: 5.8, h: 22,
      color: "#99b9a6", roofColor: "#759482", shape: "rect",
      roadNode: "r-dir-s",
      walkFromGate1: "2 min", walkFromCos: "7 min",
      timings: "8:00 AM – 6:00 PM",
      desc: "E-Block laboratory wing bordering H-Block and Parking."
    },
    {
      id: "map-hblock",
      name: "H-Block Wing",
      short: "H Block",
      aliases: "h block labs east",
      category: "Academics",
      x: 88.8, y: 76.2, w: 3.0, d: 5.0, h: 20,
      color: "#8eb09c", roofColor: "#6d8c7a", shape: "rect",
      roadNode: "r-dir-s",
      walkFromGate1: "2 min", walkFromCos: "8 min",
      timings: "8:00 AM – 6:00 PM",
      desc: "Easternmost academic wing near E-Block and Bhadson Road."
    },
    {
      id: "map-directorate",
      name: "Directorate / Admin Block",
      short: "Directorate",
      aliases: "director office registrar admin accounts",
      category: "Admin & Medical",
      x: 80.8, y: 85.2, w: 5.6, d: 4.8, h: 26,
      color: "#c2ccb9", roofColor: "#97a18e", shape: "rect",
      roadNode: "r-dir-s",
      walkFromGate1: "2 min", walkFromCos: "7 min",
      timings: "9:00 AM – 5:30 PM",
      desc: "TIET Directorate, Registrar office, fee desk & executive conference suites."
    },

    // --- SOUTH-EAST ENTRANCE, AUDI, GUEST HOUSE & PARKING ---
    {
      id: "map-jaggi",
      name: "Guest House",
      short: "Guest House",
      aliases: "guest house visitor rooms sbop jaggi",
      category: "Admin & Medical",
      x: 66.2, y: 93.4, w: 3.8, d: 4.8, h: 16,
      color: "#e6dc9c", roofColor: "#c2b676", shape: "rect",
      roadNode: "r-guest-s",
      walkFromGate1: "3 min", walkFromCos: "6 min",
      timings: "24×7 Reception",
      desc: "TIET Guest House right next to Q-Hostel and SBOP Lawns."
    },
    {
      id: "map-auditorium",
      name: "Main Auditorium (AUDI)",
      short: "AUDI",
      aliases: "auditorium main audi hall pro show orientation",
      category: "Academics",
      x: 74.6, y: 94.0, w: 4.8, d: 4.4, h: 28,
      color: "#efe9ce", roofColor: "#c9c1a2", shape: "rect",
      roadNode: "r-audi-s",
      walkFromGate1: "2 min", walkFromCos: "7 min",
      timings: "Events 9:00 AM – 9:00 PM",
      desc: "Main Auditorium for Frosh orientations, Saturnalia pro-shows & convocations."
    },
    {
      id: "map-parking",
      name: "Main Campus Parking Bay",
      short: "Parking",
      aliases: "parking car bike visitor lot main gate",
      category: "Food & Gate",
      x: 85.8, y: 87.2, w: 3.8, d: 8.5, h: 3.0,
      color: "#f4f6f8", roofColor: "#cbd2d9", shape: "parking",
      roadNode: "r-parking",
      walkFromGate1: "1 min", walkFromCos: "8 min",
      timings: "Open 24×7",
      desc: "Diagonal visitor & student parking bay just inside Main Gate."
    },
    {
      id: "map-gate1",
      name: "Main Gate (Gate 1 · Bhadson Rd)",
      short: "Main Gate",
      aliases: "main gate 1 bhadson road entry exit security cab",
      category: "Food & Gate",
      x: 91.5, y: 95.5, w: 4.2, d: 3.8, h: 10,
      color: "#e04f4f", roofColor: "#b83535", shape: "rect",
      roadNode: "r-gate-main",
      walkFromGate1: "0 min", walkFromCos: "8 min",
      timings: "Open 24×7 (ID Entry after 10 PM)",
      desc: "Primary TIET entrance off Bhadson Road — cab pickups, auto stand & security."
    },

    // --- KRAVINGS & SACRED SITES ---
    {
      id: "map-kravings",
      name: "Kravings Food Court",
      short: "Kravings",
      aliases: "kravings cafe snacks coffee food near nirvana tan",
      category: "Food & Gate",
      x: 54.0, y: 64.2, w: 4.2, d: 2.8, h: 14,
      color: "#f0c954", roofColor: "#cca434", shape: "rect",
      roadNode: "r-kravings",
      walkFromGate1: "5 min", walkFromCos: "3 min",
      timings: "9:00 AM – 11:30 PM",
      desc: "Popular food strip overlooking Nirvana Park opposite TAN & N Hostel."
    },
    {
      id: "map-gurudwara",
      name: "Guru Dwara Sahib",
      short: "Guru Dwara",
      aliases: "gurudwara gurdwara temple prayer sikh",
      category: "Admin & Medical",
      x: 24.4, y: 76.2, w: 3.6, d: 4.2, h: 18,
      color: "#f2d67c", roofColor: "#cbb058", shape: "rect",
      roadNode: "r-jh-s",
      walkFromGate1: "8 min", walkFromCos: "2 min",
      timings: "5:00 AM – 9:30 PM",
      desc: "Peaceful campus Guru Dwara nestled between M-Hostel, C-Hostel & J-Hostel."
    },
    {
      id: "map-mandir",
      name: "Shiv Mandir",
      short: "Shiv Mandir",
      aliases: "mandir temple shiv prayer worship",
      category: "Admin & Medical",
      x: 26.2, y: 71.2, w: 3.0, d: 3.4, h: 16,
      color: "#f4dd8c", roofColor: "#ccba6b", shape: "rect",
      roadNode: "r-jh-n",
      walkFromGate1: "8 min", walkFromCos: "2 min",
      timings: "5:30 AM – 9:00 PM",
      desc: "Campus temple courtyard situated just west of J-Hostel above Guru Dwara."
    },

    // --- SOUTH & WEST BOYS HOSTELS ---
    {
      id: "map-hostel-m",
      name: "M-Hostel",
      short: "M-Hostel",
      aliases: "hostel m towers west wing",
      category: "Hostels",
      x: 15.2, y: 72.2, w: 9.8, d: 13.0, h: 36,
      color: "#2f648e", roofColor: "#214b6d", shape: "mhostel",
      roadNode: "r-mh-turn",
      walkFromGate1: "10 min", walkFromCos: "3 min",
      timings: "24×7 Resident Access",
      desc: "4-wing modern high-rise residential cluster south of Synthetic Track."
    },
    {
      id: "map-hostel-j",
      name: "J-Hostel",
      short: "J-Hostel",
      aliases: "hostel j freshers courtyard night canteen",
      category: "Hostels",
      x: 31.2, y: 71.8, w: 7.4, d: 15.5, h: 28,
      color: "#2f648e", roofColor: "#214b6d", shape: "jhostel",
      roadNode: "r-jh-n",
      walkFromGate1: "8 min", walkFromCos: "3 min",
      timings: "24×7 Resident Access",
      desc: "Iconic twin-arc winged freshers hostel with inner courtyards, mess & night canteen."
    },
    {
      id: "map-hostel-h",
      name: "H-Hostel",
      short: "H-Hostel",
      aliases: "hostel h senior mess",
      category: "Hostels",
      x: 38.4, y: 71.5, w: 6.4, d: 14.5, h: 28,
      color: "#2f648e", roofColor: "#214b6d", shape: "hhostel",
      roadNode: "r-fete-s",
      walkFromGate1: "7 min", walkFromCos: "3 min",
      timings: "24×7 Resident Access",
      desc: "Hourglass H-shaped boys hostel between J-Hostel and Nirvana Park."
    },
    {
      id: "map-hostel-d",
      name: "D-Hostel",
      short: "D-Hostel",
      aliases: "hostel d southwest",
      category: "Hostels",
      x: 8.8, y: 90.0, w: 6.0, d: 10.2, h: 24,
      color: "#2f648e", roofColor: "#214b6d", shape: "rect",
      roadNode: "r-d-w",
      walkFromGate1: "10 min", walkFromCos: "5 min",
      timings: "24×7 Resident Access",
      desc: "South-west hostel block anchoring the bottom corner of campus."
    },
    {
      id: "map-hostel-c",
      name: "C-Hostel",
      short: "C-Hostel",
      aliases: "hostel c courtyard",
      category: "Hostels",
      x: 16.8, y: 89.2, w: 7.8, d: 10.8, h: 24,
      color: "#2f648e", roofColor: "#214b6d", shape: "quad-double",
      roadNode: "r-cd-s",
      walkFromGate1: "9 min", walkFromCos: "4 min",
      timings: "24×7 Resident Access",
      desc: "Twin-courtyard residential block between D-Hostel and O-Hostel."
    },
    {
      id: "map-hostel-o",
      name: "O-Hostel",
      short: "O-Hostel",
      aliases: "hostel o new",
      category: "Hostels",
      x: 23.4, y: 89.5, w: 4.2, d: 10.2, h: 28,
      color: "#2f648e", roofColor: "#214b6d", shape: "rect",
      roadNode: "r-cd-s",
      walkFromGate1: "8 min", walkFromCos: "4 min",
      timings: "24×7 Resident Access",
      desc: "Multi-storey hostel nestled between C-Hostel and B-Hostel."
    },
    {
      id: "map-hostel-b",
      name: "B-Hostel",
      short: "B-Hostel",
      aliases: "hostel b",
      category: "Hostels",
      x: 29.8, y: 89.0, w: 6.4, d: 11.4, h: 24,
      color: "#2f648e", roofColor: "#214b6d", shape: "u-quad",
      roadNode: "r-ab-s",
      walkFromGate1: "8 min", walkFromCos: "4 min",
      timings: "24×7 Resident Access",
      desc: "Courtyard boys hostel south of J-Hostel next to A-Hostel."
    },
    {
      id: "map-hostel-a",
      name: "A-Hostel",
      short: "A-Hostel",
      aliases: "hostel a",
      category: "Hostels",
      x: 37.6, y: 89.2, w: 7.4, d: 11.4, h: 24,
      color: "#2f648e", roofColor: "#214b6d", shape: "quad-grid",
      roadNode: "r-ab-s",
      walkFromGate1: "7 min", walkFromCos: "4 min",
      timings: "24×7 Resident Access",
      desc: "Classic 4-quad courtyard boys hostel directly south of H-Hostel."
    },

    // --- SOUTH GIRLS HOSTELS ---
    {
      id: "map-hostel-pg",
      name: "PG-Hostel (Girls)",
      short: "PG-Hostel",
      aliases: "pg hostel girls post graduate nirvana",
      category: "Hostels",
      x: 45.6, y: 90.0, w: 5.8, d: 10.0, h: 30,
      color: "#cf5078", roofColor: "#a8385c", shape: "rect",
      roadNode: "r-pg-s",
      walkFromGate1: "6 min", walkFromCos: "5 min",
      timings: "Secure Entry · 24×7",
      desc: "Post-Graduate Girls Hostel bordering the south-west edge of Nirvana Park."
    },
    {
      id: "map-hostel-q",
      name: "Q-Hostel (Girls)",
      short: "Q-Hostel",
      aliases: "hostel q girls nirvana",
      category: "Hostels",
      x: 55.2, y: 88.8, w: 6.4, d: 10.4, h: 30,
      color: "#cf5078", roofColor: "#a8385c", shape: "rect",
      roadNode: "r-q-s",
      walkFromGate1: "5 min", walkFromCos: "5 min",
      timings: "Secure Entry · 24×7",
      desc: "Q-Hostel Girls wing overlooking Nirvana Park pond and Guest House."
    }
  ],

  // Project Lead & Core Architecture (Zero fake contributors — real contributors join via WhatsApp Apply flow)
  teamMembers: [
    {
      id: "tm-abhijit",
      name: "Abhijit Tathgir",
      role: "LEAD",
      track: "code",
      wing: "Project Lead · ThaparPulse",
      badge: "LEAD",
      color: "#4285F4",
      variant: "gold-blue",
      rollHint: "TIET Patiala · CSE",
      contrib: "Creator & Lead of ThaparPulse — built the @thapar.edu Google OAuth gateway, 373-batch timetable engine, 216 Pool A/B & PrepX resources, 75% attendance protection, and interactive particle UI."
    }
  ],

  openContributorSlots: [
    {
      id: "slot-notes",
      initials: "PN",
      title: "Resources & Notes",
      subtitle: "APPLY TO CONTRIBUTE",
      color: "#EA4335",
      variant: "blue-red",
      topic: "Resources & Notes"
    },
    {
      id: "slot-mess",
      initials: "TM",
      title: "Timetable & Mess",
      subtitle: "APPLY TO CONTRIBUTE",
      color: "#FBBC04",
      variant: "dark-gold",
      topic: "Timetable & Batch Updates"
    },
    {
      id: "slot-dev",
      initials: "UI",
      title: "UI/UX & Web Dev",
      subtitle: "APPLY TO CONTRIBUTE",
      color: "#34A853",
      variant: "red-blue",
      topic: "UI/UX Design & Web Dev"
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
