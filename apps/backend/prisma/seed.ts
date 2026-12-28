import fs from 'node:fs/promises';
import path from 'node:path';
import zlib from 'node:zlib';
import dotenv from 'dotenv';
import argon2 from 'argon2';
import {
  AttendanceStatus,
  BatchStatus,
  CadetStatus,
  CampCategory,
  CampStatus,
  CertificateCategory,
  CertificateResult,
  ContactSubmissionStatus,
  EnrollmentStatus,
  EventStatus,
  InvoiceStatus,
  NccWing,
  NoticeStatus,
  ParticipantApprovalStatus,
  PaymentStatus,
  PrismaClient,
  RoleName,
  StorageProvider,
  SubscriptionStatus,
  TicketPriority,
  TicketStatus,
  UnitStatus,
  VerificationStatus,
  WebsiteStatus,
} from '@prisma/client';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });
dotenv.config({ path: path.resolve(process.cwd(), '../../.env') });

const prisma = new PrismaClient();
const LOCAL_UPLOAD_DIR = process.env.LOCAL_UPLOAD_DIR || './uploads';

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c ^= buf[i];
    for (let k = 0; k < 8; k += 1) {
      c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
    }
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type: string, data: Buffer): Buffer {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function createSamplePng(width: number, height: number, rgbTop: [number, number, number], rgbStripe: [number, number, number]): Buffer {
  const raw = Buffer.alloc(height * (1 + width * 3));
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (1 + width * 3);
    raw[rowStart] = 0;
    const isStripe = y > height * 0.4 && y < height * 0.56;
    const [r, g, b] = isStripe ? rgbStripe : rgbTop;
    for (let x = 0; x < width; x += 1) {
      const px = rowStart + 1 + x * 3;
      raw[px] = r;
      raw[px + 1] = g;
      raw[px + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  const compressed = zlib.deflateSync(raw);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', compressed),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function createSimplePdfBuffer(title: string, bodyLine: string): Buffer {
  const safeTitle = title.replace(/[()\\]/g, '');
  const safeBody = bodyLine.replace(/[()\\]/g, '');
  const stream = `BT /F1 18 Tf 50 740 Td (${safeTitle}) Tj 0 -30 Td /F1 12 Tf (${safeBody}) Tj ET`;
  const pdf = `%PDF-1.4
1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj
2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj
3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >> endobj
4 0 obj << /Length ${stream.length} >> stream
${stream}
endstream endobj
5 0 obj << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> endobj
xref
0 6
0000000000 65535 f 
0000000009 00000 n 
0000000058 00000 n 
0000000115 00000 n 
0000000241 00000 n 
trailer << /Size 6 /Root 1 0 R >>
startxref
360
%%EOF`;
  return Buffer.from(pdf, 'utf8');
}

async function ensureSeededFile(input: {
  unitId: string;
  objectKey: string;
  originalName: string;
  mimeType: string;
  buffer: Buffer;
  uploadedByUserId: string;
  isPublic: boolean;
}) {
  const existing = await prisma.fileMetadata.findUnique({ where: { objectKey: input.objectKey } });
  const diskPath = path.resolve(process.cwd(), LOCAL_UPLOAD_DIR, input.objectKey);
  await fs.mkdir(path.dirname(diskPath), { recursive: true });
  await fs.writeFile(diskPath, input.buffer);

  if (existing) return existing;

  return prisma.fileMetadata.create({
    data: {
      unitId: input.unitId,
      storageProvider: StorageProvider.LOCAL,
      objectKey: input.objectKey,
      originalName: input.originalName,
      mimeType: input.mimeType,
      sizeBytes: input.buffer.byteLength,
      uploadedByUserId: input.uploadedByUserId,
      isPublic: input.isPublic,
    },
  });
}

const PERMISSION_CATALOG = [
  { code: 'cadets.view', module: 'cadets', description: 'View cadet profiles and lists' },
  { code: 'cadets.create', module: 'cadets', description: 'Create new cadet records' },
  { code: 'cadets.update', module: 'cadets', description: 'Edit cadet records' },
  { code: 'batches.view', module: 'batches', description: 'View batches and enrollments' },
  { code: 'attendance.view', module: 'attendance', description: 'View parade sessions and attendance' },
  { code: 'attendance.mark', module: 'attendance', description: 'Mark and update parade attendance' },
  { code: 'camps.view', module: 'camps', description: 'View camps and participant lists' },
  { code: 'camps.participants.manage', module: 'camps', description: 'Manage camp participant nominations' },
  { code: 'certificates.view', module: 'certificates', description: 'View certificate records' },
  { code: 'notices.view', module: 'notices', description: 'View unit notices' },
  { code: 'events.view', module: 'events', description: 'View unit events' },
  { code: 'events.manage', module: 'events', description: 'Create and update unit events' },
  { code: 'gallery.view', module: 'gallery', description: 'View gallery albums and images' },
  { code: 'gallery.upload', module: 'gallery', description: 'Upload photos to gallery albums' },
  { code: 'reports.view', module: 'reports', description: 'View and export unit reports' },
];

async function main() {
  const superAdminEmail = process.env.SEED_SUPER_ADMIN_EMAIL || 'superadmin@nccsaas.local';
  const superAdminPassword = process.env.SEED_SUPER_ADMIN_PASSWORD || 'ChangeMeSuperAdmin!2026';
  const adminEmail = process.env.SEED_ADMIN_EMAIL || 'ano.demo@nccsaas.local';
  const adminPassword = process.env.SEED_ADMIN_PASSWORD || 'ChangeMeUnitAdmin!2026';
  const operatorEmail = process.env.SEED_OPERATOR_EMAIL || 'operator.demo@nccsaas.local';
  const operatorPassword = process.env.SEED_OPERATOR_PASSWORD || 'ChangeMeOperator!2026';

  console.log('Seeding roles...');
  const superAdminRole = await prisma.role.upsert({
    where: { name: RoleName.SUPER_ADMIN },
    update: {},
    create: { name: RoleName.SUPER_ADMIN, description: 'Platform Owner / Super Administrator' },
  });

  const adminRole = await prisma.role.upsert({
    where: { name: RoleName.ADMIN },
    update: {},
    create: { name: RoleName.ADMIN, description: 'NCC Unit ANO / CTO / Administrator' },
  });

  const operatorRole = await prisma.role.upsert({
    where: { name: RoleName.OPERATOR },
    update: {},
    create: { name: RoleName.OPERATOR, description: 'Authorized Unit Operator / Cadet Captain' },
  });

  console.log('Seeding permissions...');
  const permissions = [];
  for (const perm of PERMISSION_CATALOG) {
    const record = await prisma.permission.upsert({
      where: { code: perm.code },
      update: { module: perm.module, description: perm.description },
      create: perm,
    });
    permissions.push(record);
  }

  console.log('Seeding subscription plans...');
  const starterPlan = await prisma.subscriptionPlan.upsert({
    where: { code: 'STARTER' },
    update: {},
    create: {
      code: 'STARTER',
      name: 'Starter',
      description: 'Essential NCC unit record and parade management for smaller institutions.',
      priceInPaise: 0,
      billingCycleDays: 30,
      maxCadets: 150,
      maxOperators: 2,
      storageQuotaMb: 1024,
      isPublicPortalIncluded: true,
      isReportsIncluded: true,
      sortOrder: 1,
    },
  });

  await prisma.subscriptionPlan.upsert({
    where: { code: 'PROFESSIONAL' },
    update: {},
    create: {
      code: 'PROFESSIONAL',
      name: 'Professional',
      description: 'Full-featured unit management with camps, certificates, study library, and exports.',
      priceInPaise: 0,
      billingCycleDays: 30,
      maxCadets: 600,
      maxOperators: 10,
      storageQuotaMb: 10240,
      isPublicPortalIncluded: true,
      isReportsIncluded: true,
      sortOrder: 2,
    },
  });

  const enterprisePlan = await prisma.subscriptionPlan.upsert({
    where: { code: 'ENTERPRISE' },
    update: {},
    create: {
      code: 'ENTERPRISE',
      name: 'Enterprise',
      description: 'High-capacity plan for large colleges, universities, and multi-division wings.',
      priceInPaise: 0,
      billingCycleDays: 365,
      maxCadets: 5000,
      maxOperators: 50,
      storageQuotaMb: 51200,
      isPublicPortalIncluded: true,
      isReportsIncluded: true,
      sortOrder: 3,
    },
  });

  console.log('Seeding Super Admin...');
  const superAdmin = await prisma.user.upsert({
    where: { email: superAdminEmail },
    update: {},
    create: {
      email: superAdminEmail,
      passwordHash: await argon2.hash(superAdminPassword),
      fullName: 'Platform Super Admin',
      roleId: superAdminRole.id,
      isActive: true,
    },
  });

  console.log('Seeding sample NCC unit...');
  const demoUnit = await prisma.unit.upsert({
    where: { slug: '1-maharashtra-bn-ncc-demo' },
    update: {
      certificateCategories: ['RDC Merit', 'Best Cadet Award', 'Weapon Training Excellence'],
    },
    create: {
      name: '1 Maharashtra Battalion NCC (Demo)',
      slug: '1-maharashtra-bn-ncc-demo',
      institutionName: 'Model Institute of Technology, Pune',
      wing: NccWing.ARMY,
      unitType: 'Senior Division / Senior Wing',
      address: 'Shivajinagar Campus, University Road',
      city: 'Pune',
      state: 'Maharashtra',
      pinCode: '411005',
      officialEmail: 'ncc.demo@mitpune.edu.in',
      contactNumber: '+91-20-25500000',
      anoName: 'Lt. Rajesh Kulkarni',
      status: UnitStatus.APPROVED,
      publicPortalEnabled: true,
      certificateCategories: ['RDC Merit', 'Best Cadet Award', 'Weapon Training Excellence'],
    },
  });

  const now = new Date();
  const oneYearLater = new Date(now);
  oneYearLater.setFullYear(oneYearLater.getFullYear() + 1);

  const existingSub = await prisma.subscription.findFirst({
    where: { unitId: demoUnit.id },
  });

  const demoSubscription = existingSub
    ? await prisma.subscription.update({
        where: { id: existingSub.id },
        data: { planId: enterprisePlan.id, status: SubscriptionStatus.ACTIVE },
      })
    : await prisma.subscription.create({
        data: {
          unitId: demoUnit.id,
          planId: enterprisePlan.id,
          status: SubscriptionStatus.ACTIVE,
          currentPeriodStart: now,
          currentPeriodEnd: oneYearLater,
        },
      });

  console.log('Seeding Unit Admin and Operator...');
  const unitAdmin = await prisma.user.upsert({
    where: { email: adminEmail },
    update: {},
    create: {
      unitId: demoUnit.id,
      email: adminEmail,
      passwordHash: await argon2.hash(adminPassword),
      fullName: 'Lt. Rajesh Kulkarni',
      phone: '+91-9800000001',
      roleId: adminRole.id,
      isActive: true,
    },
  });

  const unitOperator = await prisma.user.upsert({
    where: { email: operatorEmail },
    update: {},
    create: {
      unitId: demoUnit.id,
      email: operatorEmail,
      passwordHash: await argon2.hash(operatorPassword),
      fullName: 'SUO Aarav Deshmukh',
      phone: '+91-9800000002',
      roleId: operatorRole.id,
      isActive: true,
    },
  });

  const defaultOperatorPermCodes = [
    'cadets.view',
    'batches.view',
    'attendance.view',
    'attendance.mark',
    'notices.view',
    'events.view',
  ];

  for (const perm of permissions.filter((p) => defaultOperatorPermCodes.includes(p.code))) {
    await prisma.userPermission.upsert({
      where: {
        userId_permissionId: {
          userId: unitOperator.id,
          permissionId: perm.id,
        },
      },
      update: {},
      create: {
        userId: unitOperator.id,
        permissionId: perm.id,
        grantedByUserId: unitAdmin.id,
      },
    });
  }

  const extraOperators = [
    { email: 'op.ananya@nccsaas.local', fullName: 'UO Ananya Joshi', phone: '+91-9800000011', perms: ['cadets.view', 'attendance.view', 'attendance.mark'] },
    { email: 'op.rohan@nccsaas.local', fullName: 'SGT Rohan Patil', phone: '+91-9800000012', perms: ['cadets.view', 'camps.view', 'camps.participants.manage'] },
    { email: 'op.sneha@nccsaas.local', fullName: 'CPL Sneha Nair', phone: '+91-9800000013', perms: ['cadets.view', 'events.view', 'events.manage'] },
    { email: 'op.kabir@nccsaas.local', fullName: 'LCPL Kabir Verma', phone: '+91-9800000014', perms: ['cadets.view', 'gallery.view', 'gallery.upload'] },
    { email: 'op.meera@nccsaas.local', fullName: 'SGT Meera Kulkarni', phone: '+91-9800000015', perms: ['cadets.view', 'certificates.view', 'reports.view'] },
    { email: 'op.siddharth@nccsaas.local', fullName: 'CQMS Siddharth Rao', phone: '+91-9800000016', perms: ['cadets.view', 'batches.view', 'attendance.view'] },
    { email: 'op.priya@nccsaas.local', fullName: 'QMS Priya Iyer', phone: '+91-9800000017', perms: ['cadets.view', 'notices.view', 'events.view'] },
    { email: 'op.vikram@nccsaas.local', fullName: 'UO Vikramaditya Joshi', phone: '+91-9800000018', perms: ['cadets.view', 'cadets.create', 'attendance.mark'] },
    { email: 'op.aditya@nccsaas.local', fullName: 'SUO Aditya Sawant', phone: '+91-9800000019', perms: ['cadets.view', 'reports.view', 'camps.view'], isActive: false },
  ];

  const operatorPasswordHash = await argon2.hash(operatorPassword);
  for (const eo of extraOperators) {
    const opUser = await prisma.user.upsert({
      where: { email: eo.email },
      update: {},
      create: {
        unitId: demoUnit.id,
        email: eo.email,
        passwordHash: operatorPasswordHash,
        fullName: eo.fullName,
        phone: eo.phone,
        roleId: operatorRole.id,
        isActive: eo.isActive ?? true,
      },
    });
    for (const perm of permissions.filter((p) => eo.perms.includes(p.code))) {
      await prisma.userPermission.upsert({
        where: { userId_permissionId: { userId: opUser.id, permissionId: perm.id } },
        update: {},
        create: { userId: opUser.id, permissionId: perm.id, grantedByUserId: unitAdmin.id },
      });
    }
  }

  console.log('Seeding batches and sample cadets...');
  const batchSD = await prisma.batch.upsert({
    where: {
      unitId_name_academicYear: {
        unitId: demoUnit.id,
        name: 'SD Army Alpha',
        academicYear: '2026-27',
      },
    },
    update: {},
    create: {
      unitId: demoUnit.id,
      name: 'SD Army Alpha',
      academicYear: '2026-27',
      division: 'Senior Division',
      status: BatchStatus.ACTIVE,
    },
  });

  const batchSW = await prisma.batch.upsert({
    where: {
      unitId_name_academicYear: {
        unitId: demoUnit.id,
        name: 'SW Army Bravo',
        academicYear: '2026-27',
      },
    },
    update: {},
    create: {
      unitId: demoUnit.id,
      name: 'SW Army Bravo',
      academicYear: '2026-27',
      division: 'Senior Wing',
      status: BatchStatus.ACTIVE,
    },
  });

  const extraBatchSeeds = [
    { name: 'SD Army Charlie', academicYear: '2026-27', division: 'Senior Division', status: BatchStatus.ACTIVE },
    { name: 'SW Army Delta', academicYear: '2026-27', division: 'Senior Wing', status: BatchStatus.ACTIVE },
    { name: 'SD Signals Platoon', academicYear: '2026-27', division: 'Senior Division', status: BatchStatus.ACTIVE },
    { name: 'SW Medical Detachment', academicYear: '2026-27', division: 'Senior Wing', status: BatchStatus.ACTIVE },
    { name: 'JD Army Squad A', academicYear: '2026-27', division: 'Junior Division', status: BatchStatus.ACTIVE },
    { name: 'JW Army Squad B', academicYear: '2026-27', division: 'Junior Wing', status: BatchStatus.ACTIVE },
    { name: 'SD Army Alpha', academicYear: '2025-26', division: 'Senior Division', status: BatchStatus.ARCHIVED },
    { name: 'SW Army Bravo', academicYear: '2025-26', division: 'Senior Wing', status: BatchStatus.ARCHIVED },
  ];

  const extraBatches = [];
  for (const eb of extraBatchSeeds) {
    const b = await prisma.batch.upsert({
      where: {
        unitId_name_academicYear: {
          unitId: demoUnit.id,
          name: eb.name,
          academicYear: eb.academicYear,
        },
      },
      update: {},
      create: {
        unitId: demoUnit.id,
        name: eb.name,
        academicYear: eb.academicYear,
        division: eb.division,
        status: eb.status,
      },
    });
    extraBatches.push(b);
  }

  const sampleCadets = [
    {
      registrationNumber: 'MH26SDA100001',
      fullName: 'Aarav Deshmukh',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Senior Under Officer',
      status: CadetStatus.ACTIVE,
      batchId: batchSD.id,
      email: 'aarav.deshmukh@mitpune.edu.in',
      contactNumber: '+91-9822001001',
      bloodGroup: 'O+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '14 Prabhat Road, Deccan Gymkhana, Pune 411004',
      guardianName: 'Prakash Deshmukh',
      guardianContact: '+91-9822009001',
    },
    {
      registrationNumber: 'MH26SWA100002',
      fullName: 'Ananya Joshi',
      gender: 'Female',
      wing: NccWing.ARMY,
      division: 'Senior Wing',
      rank: 'Under Officer',
      status: CadetStatus.ACTIVE,
      batchId: batchSW.id,
      email: 'ananya.joshi@mitpune.edu.in',
      contactNumber: '+91-9822001002',
      bloodGroup: 'A+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '28 Bhandarkar Road, Shivajinagar, Pune 411004',
      guardianName: 'Sunil Joshi',
      guardianContact: '+91-9822009002',
    },
    {
      registrationNumber: 'MH26SDA100003',
      fullName: 'Rohan Patil',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Sergeant',
      status: CadetStatus.ACTIVE,
      batchId: batchSD.id,
      email: 'rohan.patil@mitpune.edu.in',
      contactNumber: '+91-9822001003',
      bloodGroup: 'B+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '105 Kothrud Paud Road, Pune 411038',
      guardianName: 'Sanjay Patil',
      guardianContact: '+91-9822009003',
    },
    {
      registrationNumber: 'MH26SWA100004',
      fullName: 'Sneha Nair',
      gender: 'Female',
      wing: NccWing.ARMY,
      division: 'Senior Wing',
      rank: 'Corporal',
      status: CadetStatus.ACTIVE,
      batchId: batchSW.id,
      email: 'sneha.nair@mitpune.edu.in',
      contactNumber: '+91-9822001004',
      bloodGroup: 'AB+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '9 Aundh DP Road, Pune 411007',
      guardianName: 'Ramesh Nair',
      guardianContact: '+91-9822009004',
    },
    {
      registrationNumber: 'MH26SDA100005',
      fullName: 'Kabir Verma',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Lance Corporal',
      status: CadetStatus.ACTIVE,
      batchId: batchSD.id,
      email: 'kabir.verma@mitpune.edu.in',
      contactNumber: '+91-9822001005',
      bloodGroup: 'O-',
      collegeName: 'Model Institute of Technology, Pune',
      address: '72 Baner Balewadi High Street, Pune 411045',
      guardianName: 'Rajeev Verma',
      guardianContact: '+91-9822009005',
    },
    {
      registrationNumber: 'MH26SWA100006',
      fullName: 'Meera Kulkarni',
      gender: 'Female',
      wing: NccWing.ARMY,
      division: 'Senior Wing',
      rank: 'Sergeant',
      status: CadetStatus.ACTIVE,
      batchId: batchSW.id,
      email: 'meera.kulkarni@mitpune.edu.in',
      contactNumber: '+91-9822001006',
      bloodGroup: 'B+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '44 Karve Nagar, Pune 411052',
      guardianName: 'Vivek Kulkarni',
      guardianContact: '+91-9822009006',
    },
    {
      registrationNumber: 'MH26SDA100007',
      fullName: 'Siddharth Rao',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Cadet',
      status: CadetStatus.ACTIVE,
      batchId: batchSD.id,
      email: 'siddharth.rao@mitpune.edu.in',
      contactNumber: '+91-9822001007',
      bloodGroup: 'A-',
      collegeName: 'Model Institute of Technology, Pune',
      address: '19 Camp East Street, Pune 411001',
      guardianName: 'Mohan Rao',
      guardianContact: '+91-9822009007',
    },
    {
      registrationNumber: 'MH26SWA100008',
      fullName: 'Priya Iyer',
      gender: 'Female',
      wing: NccWing.ARMY,
      division: 'Senior Wing',
      rank: 'Quarter Master Sergeant',
      status: CadetStatus.ACTIVE,
      batchId: batchSW.id,
      email: 'priya.iyer@mitpune.edu.in',
      contactNumber: '+91-9822001008',
      bloodGroup: 'O+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '33 Viman Nagar, Pune 411014',
      guardianName: 'Subramanian Iyer',
      guardianContact: '+91-9822009008',
    },
    {
      registrationNumber: 'MH26SDA100009',
      fullName: 'Vikramaditya Joshi',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Cadet',
      status: CadetStatus.ACTIVE,
      batchId: extraBatches[0]?.id ?? batchSD.id,
      email: 'vikram.joshi@mitpune.edu.in',
      contactNumber: '+91-9822001009',
      bloodGroup: 'A+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '61 Model Colony, Shivajinagar, Pune 411016',
      guardianName: 'Anil Joshi',
      guardianContact: '+91-9822009009',
    },
    {
      registrationNumber: 'MH25SDA090010',
      fullName: 'Aditya Sawant',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Senior Under Officer',
      status: CadetStatus.ALUMNI,
      batchId: batchSD.id,
      email: 'aditya.sawant@mitpune.edu.in',
      contactNumber: '+91-9822001010',
      bloodGroup: 'B-',
      collegeName: 'Model Institute of Technology, Pune',
      address: '12 Koregaon Park Lane 5, Pune 411001',
      guardianName: 'Dilip Sawant',
      guardianContact: '+91-9822009010',
    },
    {
      registrationNumber: 'MH26SWA100011',
      fullName: 'Ishita Gokhale',
      gender: 'Female',
      wing: NccWing.ARMY,
      division: 'Senior Wing',
      rank: 'Corporal',
      status: CadetStatus.ACTIVE,
      batchId: extraBatches[1]?.id ?? batchSW.id,
      email: 'ishita.gokhale@mitpune.edu.in',
      contactNumber: '+91-9822001011',
      bloodGroup: 'O+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '82 Sadashiv Peth, Pune 411030',
      guardianName: 'Shirish Gokhale',
      guardianContact: '+91-9822009011',
    },
    {
      registrationNumber: 'MH26SDA100012',
      fullName: 'Devansh Bhosale',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Lance Corporal',
      status: CadetStatus.ACTIVE,
      batchId: extraBatches[2]?.id ?? batchSD.id,
      email: 'devansh.bhosale@mitpune.edu.in',
      contactNumber: '+91-9822001012',
      bloodGroup: 'AB-',
      collegeName: 'Model Institute of Technology, Pune',
      address: '5 Warje Malwadi, Pune 411058',
      guardianName: 'Pratap Bhosale',
      guardianContact: '+91-9822009012',
    },
    {
      registrationNumber: 'MH26SWA100013',
      fullName: 'Nandini Chavan',
      gender: 'Female',
      wing: NccWing.ARMY,
      division: 'Senior Wing',
      rank: 'Cadet',
      status: CadetStatus.ACTIVE,
      batchId: extraBatches[3]?.id ?? batchSW.id,
      email: 'nandini.chavan@mitpune.edu.in',
      contactNumber: '+91-9822001013',
      bloodGroup: 'A+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '21 Pashan Sus Road, Pune 411021',
      guardianName: 'Suresh Chavan',
      guardianContact: '+91-9822009013',
    },
    {
      registrationNumber: 'MH26SDA100014',
      fullName: 'Pranav Shinde',
      gender: 'Male',
      wing: NccWing.ARMY,
      division: 'Senior Division',
      rank: 'Sergeant',
      status: CadetStatus.ACTIVE,
      batchId: batchSD.id,
      email: 'pranav.shinde@mitpune.edu.in',
      contactNumber: '+91-9822001014',
      bloodGroup: 'B+',
      collegeName: 'Model Institute of Technology, Pune',
      address: '17 Wakad Hinjewadi Road, Pune 411057',
      guardianName: 'Mahesh Shinde',
      guardianContact: '+91-9822009014',
    },
  ];

  for (let idx = 0; idx < sampleCadets.length; idx += 1) {
    const c = sampleCadets[idx];
    const photoMeta = await ensureSeededFile({
      unitId: demoUnit.id,
      objectKey: `units/${demoUnit.id}/cadets/seed-${c.registrationNumber.toLowerCase()}.png`,
      originalName: `${c.registrationNumber.toLowerCase()}.png`,
      mimeType: 'image/png',
      buffer: createSamplePng(
        240,
        300,
        idx % 2 === 0 ? [15, 32, 61] : [29, 55, 102],
        idx % 3 === 0 ? [234, 88, 12] : [217, 119, 6],
      ),
      uploadedByUserId: unitAdmin.id,
      isPublic: false,
    });

    const cadet = await prisma.cadet.upsert({
      where: { registrationNumber: c.registrationNumber },
      update: {
        email: c.email,
        contactNumber: c.contactNumber,
        bloodGroup: c.bloodGroup,
        collegeName: c.collegeName,
        address: c.address,
        guardianName: c.guardianName,
        guardianContact: c.guardianContact,
        photoFileId: photoMeta.id,
      },
      create: {
        registrationNumber: c.registrationNumber,
        fullName: c.fullName,
        gender: c.gender,
        wing: c.wing,
        division: c.division,
        rank: c.rank,
        status: c.status,
        email: c.email,
        contactNumber: c.contactNumber,
        bloodGroup: c.bloodGroup,
        collegeName: c.collegeName,
        address: c.address,
        guardianName: c.guardianName,
        guardianContact: c.guardianContact,
        photoFileId: photoMeta.id,
      },
    });

    const existingEnrollment = await prisma.cadetEnrollment.findFirst({
      where: {
        unitId: demoUnit.id,
        cadetId: cadet.id,
        batchId: c.batchId,
      },
    });

    if (!existingEnrollment) {
      await prisma.cadetEnrollment.create({
        data: {
          unitId: demoUnit.id,
          cadetId: cadet.id,
          batchId: c.batchId,
          status: EnrollmentStatus.ACTIVE,
        },
      });
    }
  }

  console.log('Seeding platform website settings & demo unit public website...');
  await prisma.platformWebsiteSettings.upsert({
    where: { id: 'global' },
    update: {},
    create: {
      id: 'global',
      defaultTemplate: 'classic-navy',
      customDomainsEnabled: false,
      allowPublicIndexingByDefault: true,
      moderationPolicyNote: 'Only verified NCC units may publish public websites.',
    },
  });

  await prisma.unitWebsite.upsert({
    where: { unitId: demoUnit.id },
    update: {},
    create: {
      unitId: demoUnit.id,
      status: WebsiteStatus.PUBLISHED,
      templateKey: 'classic-navy',
      siteTitle: '1 Maharashtra Battalion NCC — Model Institute of Technology',
      tagline: 'Unity and Discipline · Senior Division & Senior Wing Army Wing',
      welcomeMessage:
        'Welcome to the official digital portal of 1 Maharashtra Battalion NCC at Model Institute of Technology, Pune. Explore our parade activities, camps, cadet achievements, and training resources.',
      aboutIntro:
        'Established to cultivate character, comradeship, discipline, leadership, and selfless service among students, our NCC unit actively participates in ATC, CATC, RDC, and social outreach initiatives across Maharashtra.',
      aboutHistory:
        'Since its inception at Model Institute of Technology, Pune, the unit has trained hundreds of cadets for A, B, and C Certificate examinations and commissioned several alumni into the Indian Armed Forces.',
      objectives:
        'Develop leadership, civic responsibility, disaster-response readiness, and national integration through structured drill, camps, and community service.',
      trainingHighlights:
        'Weekly parade drill, weapon training theory, map reading, firing practice, obstacle training, and annual training camps.',
      anoProfileName: 'Lt. Rajesh Kulkarni',
      anoProfileRank: 'Lieutenant (ANO)',
      anoProfileBio:
        'Associate NCC Officer leading Senior Division and Senior Wing training, camp coordination, and C Certificate preparation.',
      showAnoProfile: true,
      showContactPhone: true,
      showContactEmail: true,
      publicEmail: demoUnit.officialEmail,
      publicPhone: demoUnit.contactNumber,
      publicAddress: `${demoUnit.address}, ${demoUnit.city}, ${demoUnit.state} - ${demoUnit.pinCode}`,
      metaTitle: '1 Maharashtra Battalion NCC (Demo) | Official Unit Portal',
      metaDescription:
        'Official NCC unit portal of Model Institute of Technology, Pune. View public cadet directory, gallery, study materials, events, and notices.',
      allowIndexing: true,
      cadetDirectoryEnabled: true,
      publishedAt: new Date(),
      navigationConfig: [
        { key: 'home', label: 'Home', enabled: true, order: 1 },
        { key: 'about', label: 'About Us', enabled: true, order: 2 },
        { key: 'cadets', label: 'Cadets', enabled: true, order: 3 },
        { key: 'gallery', label: 'Gallery', enabled: true, order: 4 },
        { key: 'study-materials', label: 'Study Materials', enabled: true, order: 5 },
        { key: 'events', label: 'Events & Reports', enabled: true, order: 6 },
        { key: 'notices', label: 'Notices', enabled: true, order: 7 },
        { key: 'achievements', label: 'Achievements', enabled: true, order: 8 },
        { key: 'contact', label: 'Contact Us', enabled: true, order: 9 },
      ],
    },
  });

  const seededCadets = await prisma.cadet.findMany({
    where: {
      registrationNumber: {
        in: [
          'MH26SDA100001',
          'MH26SWA100002',
          'MH26SDA100003',
          'MH26SWA100004',
          'MH26SDA100005',
          'MH26SWA100006',
          'MH26SDA100007',
          'MH26SWA100008',
          'MH26SDA100009',
          'MH26SWA100011',
          'MH26SDA100012',
          'MH26SWA100013',
          'MH26SDA100014',
        ],
      },
    },
    orderBy: { registrationNumber: 'asc' },
  });

  for (const sc of seededCadets.slice(0, 11)) {
    const cadetSlug = sc.fullName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    await prisma.cadetPublicProfile.upsert({
      where: { cadetId: sc.id },
      update: {},
      create: {
        unitId: demoUnit.id,
        cadetId: sc.id,
        slug: cadetSlug,
        isPublished: true,
        isMinor: false,
        guardianConsentVerified: true,
        showRegistrationNumber: sc.registrationNumber === 'MH26SDA100001',
        showPhoto: true,
        showBatch: true,
        showAchievements: true,
        showParticipation: true,
        shortBio: `${sc.rank} serving in ${sc.division ?? 'NCC'} (${sc.wing} Wing).`,
        approvedByUserId: unitAdmin.id,
        approvedAt: new Date(),
      },
    });
  }

  console.log('Seeding parades, attendance, camps, certificates, gallery, study materials...');

  // Parade sessions & attendance (10 sessions)
  const allDemoCadets = await prisma.cadet.findMany({
    where: {
      enrollments: { some: { unitId: demoUnit.id, status: EnrollmentStatus.ACTIVE } },
      status: CadetStatus.ACTIVE,
    },
    orderBy: { registrationNumber: 'asc' },
  });

  const paradeSeeds = [
    { title: 'Sunday Morning Ceremonial Drill', daysAgo: 45, batchId: batchSD.id, venue: 'Main Parade Ground' },
    { title: 'Weapon Training & Map Reading Parade', daysAgo: 38, batchId: batchSW.id, venue: 'Training Block B' },
    { title: 'Squad Drill & Saluting Practice', daysAgo: 31, batchId: batchSD.id, venue: 'Main Parade Ground' },
    { title: 'Field Craft & Battle Craft Session', daysAgo: 24, batchId: null, venue: 'Campus Obstacle Track' },
    { title: 'Rifle Stripping & Assembling Drill', daysAgo: 20, batchId: batchSD.id, venue: 'Armoury Courtyard' },
    { title: 'Compass Navigation & Night March Prep', daysAgo: 16, batchId: batchSW.id, venue: 'Main Institutional Ground' },
    { title: 'Disaster Management & First Aid Parade', daysAgo: 12, batchId: null, venue: 'Auditorium Lawn' },
    { title: 'Guard of Honour Rehearsal Parade', daysAgo: 8, batchId: batchSD.id, venue: 'Main Parade Ground' },
    { title: 'Pre-ATC Kit Inspection & PT Parade', daysAgo: 5, batchId: batchSW.id, venue: 'Sports Complex' },
    { title: 'Combined Unit Inspection Parade', daysAgo: 2, batchId: null, venue: 'Main Institutional Ground' },
  ];

  for (let pIdx = 0; pIdx < paradeSeeds.length; pIdx += 1) {
    const ps = paradeSeeds[pIdx];
    const existingParade = await prisma.paradeSession.findFirst({
      where: { unitId: demoUnit.id, title: ps.title },
    });
    if (!existingParade) {
      const sessionDate = new Date();
      sessionDate.setDate(sessionDate.getDate() - ps.daysAgo);
      const createdParade = await prisma.paradeSession.create({
        data: {
          unitId: demoUnit.id,
          batchId: ps.batchId,
          title: ps.title,
          sessionDate,
          startTime: '06:30',
          endTime: '09:00',
          venue: ps.venue,
          createdByUserId: unitAdmin.id,
        },
      });

      for (let i = 0; i < allDemoCadets.length; i += 1) {
        const roll = (i + pIdx) % 10;
        const status =
          roll === 8
            ? AttendanceStatus.ABSENT
            : roll === 9
              ? AttendanceStatus.EXCUSED
              : roll === 7 && pIdx % 2 === 0
                ? AttendanceStatus.ON_LEAVE
                : AttendanceStatus.PRESENT;
        await prisma.attendanceRecord.create({
          data: {
            unitId: demoUnit.id,
            paradeSessionId: createdParade.id,
            cadetId: allDemoCadets[i].id,
            status,
            markedByUserId: unitAdmin.id,
          },
        });
      }
    }
  }

  // Camps (10 camps)
  const campSeeds = [
    {
      name: 'Annual Training Camp (ATC) Pune',
      category: CampCategory.ATC,
      location: 'Aundh Military Camp, Pune',
      offsetDays: -60,
      durationDays: 10,
      capacity: 40,
      status: CampStatus.COMPLETED,
      description: '10-day annual training camp covering drill, firing, map reading, and field craft.',
      attended: true,
    },
    {
      name: 'Combined Annual Training Camp (CATC)',
      category: CampCategory.CATC,
      location: 'Khadakwasla Training Area, Pune',
      offsetDays: 15,
      durationDays: 10,
      capacity: 30,
      status: CampStatus.UPCOMING,
      description: 'Pre-RDC selection & B/C Certificate eligibility training camp.',
      attended: false,
    },
    {
      name: 'Republic Day Camp (RDC) Pre-Selection',
      category: CampCategory.RDC,
      location: 'NCC Group HQ, Pune',
      offsetDays: -30,
      durationDays: 12,
      capacity: 15,
      status: CampStatus.COMPLETED,
      description: 'Group-level selection camp for Rajpath Guard of Honour and Cultural contingent.',
      attended: true,
    },
    {
      name: 'Thal Sainik Camp (TSC) Conditioning',
      category: CampCategory.TSC,
      location: 'Ahmednagar Firing Range',
      offsetDays: 25,
      durationDays: 10,
      capacity: 25,
      status: CampStatus.UPCOMING,
      description: 'Obstacle course, judging distance, health & hygiene, and map reading camp.',
      attended: false,
    },
    {
      name: 'National Integration Camp (NIC) Kolhapur',
      category: CampCategory.OTHER,
      customType: 'NIC',
      location: 'Shivaji University Campus, Kolhapur',
      offsetDays: -2,
      durationDays: 8,
      capacity: 20,
      status: CampStatus.ONGOING,
      description: 'Inter-directorate cultural exchange and national integration camp.',
      attended: true,
    },
    {
      name: 'Army Attachment Camp (15 Maratha LI)',
      category: CampCategory.OTHER,
      customType: 'Army Attachment',
      location: 'Kirkee Cantonment, Pune',
      offsetDays: -90,
      durationDays: 14,
      capacity: 18,
      status: CampStatus.COMPLETED,
      description: 'Two-week infantry unit attachment for Senior Division cadets.',
      attended: true,
    },
    {
      name: 'Trekking Expedition — Sahyadri Range',
      category: CampCategory.OTHER,
      customType: 'Trekking',
      location: 'Sinhagad — Torna Trail, Pune',
      offsetDays: 40,
      durationDays: 7,
      capacity: 35,
      status: CampStatus.UPCOMING,
      description: 'Endurance trekking and environmental conservation camp.',
      attended: false,
    },
    {
      name: 'Rock Climbing & Mountaineering Camp',
      category: CampCategory.OTHER,
      customType: 'Adventure',
      location: 'Uttarkashi / NIM Base',
      offsetDays: 55,
      durationDays: 12,
      capacity: 12,
      status: CampStatus.UPCOMING,
      description: 'Basic adventure and mountain rescue fundamentals.',
      attended: false,
    },
    {
      name: 'Inter-Group Firing & Drill Camp',
      category: CampCategory.CATC,
      location: 'Dighi Firing Range, Pune',
      offsetDays: -115,
      durationDays: 8,
      capacity: 30,
      status: CampStatus.COMPLETED,
      description: '0.22 rifle grouping, snap shooting, and squad drill competition prep.',
      attended: true,
    },
    {
      name: 'Monsoon Disaster Response Camp (Cancelled)',
      category: CampCategory.OTHER,
      customType: 'SDMA',
      location: 'NDRF Talegaon Training Base',
      offsetDays: -45,
      durationDays: 5,
      capacity: 25,
      status: CampStatus.CANCELLED,
      description: 'Rescheduled due to university end-semester examinations.',
      attended: false,
    },
  ];

  for (let cIdx = 0; cIdx < campSeeds.length; cIdx += 1) {
    const cs = campSeeds[cIdx];
    const existingCamp = await prisma.camp.findFirst({
      where: { unitId: demoUnit.id, name: cs.name },
    });
    if (!existingCamp) {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() + cs.offsetDays);
      const endDate = new Date(startDate);
      endDate.setDate(endDate.getDate() + cs.durationDays);
      const camp = await prisma.camp.create({
        data: {
          unitId: demoUnit.id,
          name: cs.name,
          category: cs.category,
          customType: cs.customType ?? null,
          location: cs.location,
          startDate,
          endDate,
          capacity: cs.capacity,
          status: cs.status,
          description: cs.description,
        },
      });
      for (const sc of seededCadets.slice(0, 4)) {
        await prisma.campParticipant.create({
          data: {
            unitId: demoUnit.id,
            campId: camp.id,
            cadetId: sc.id,
            nominationStatus: cs.attended
              ? ParticipantApprovalStatus.APPROVED
              : ParticipantApprovalStatus.NOMINATED,
            attended: cs.attended,
            completed: cs.status === CampStatus.COMPLETED,
          },
        });
      }
    }
  }

  // Certificates (10 records across A, B, C, and custom categories)
  const certificateSeeds = [
    {
      cadetIdx: 0,
      category: CertificateCategory.C_CERTIFICATE,
      customCategory: null,
      examName: 'NCC C Certificate Examination 2026',
      examDate: new Date('2026-02-18T00:00:00Z'),
      certificateNumber: 'NCC/MH/C/2026/0142',
      result: CertificateResult.PASSED,
      issueDate: new Date('2026-05-01T00:00:00Z'),
      remarks: 'Alpha Grade distinction',
    },
    {
      cadetIdx: 1,
      category: CertificateCategory.B_CERTIFICATE,
      customCategory: null,
      examName: 'NCC B Certificate Examination 2026',
      examDate: new Date('2026-02-11T00:00:00Z'),
      certificateNumber: 'NCC/MH/B/2026/0884',
      result: CertificateResult.PASSED,
      issueDate: new Date('2026-04-20T00:00:00Z'),
      remarks: 'Top scorer in Senior Wing',
    },
    {
      cadetIdx: 2,
      category: CertificateCategory.B_CERTIFICATE,
      customCategory: null,
      examName: 'NCC B Certificate Examination 2026 (Batch II)',
      examDate: new Date('2026-02-11T00:00:00Z'),
      certificateNumber: null,
      result: CertificateResult.PENDING,
      issueDate: null,
      remarks: 'Awaiting Directorate verification',
    },
    {
      cadetIdx: 3,
      category: CertificateCategory.B_CERTIFICATE,
      customCategory: null,
      examName: 'NCC B Certificate Supplementary 2026',
      examDate: new Date('2026-03-14T00:00:00Z'),
      certificateNumber: 'NCC/MH/B/2026/0912',
      result: CertificateResult.PASSED,
      issueDate: new Date('2026-05-12T00:00:00Z'),
      remarks: null,
    },
    {
      cadetIdx: 4,
      category: CertificateCategory.A_CERTIFICATE,
      customCategory: null,
      examName: 'NCC A Certificate Junior Wing Archive',
      examDate: new Date('2024-02-10T00:00:00Z'),
      certificateNumber: 'NCC/MH/A/2024/0310',
      result: CertificateResult.PASSED,
      issueDate: new Date('2024-04-15T00:00:00Z'),
      remarks: 'Transferred from school JD troop',
    },
    {
      cadetIdx: 5,
      category: CertificateCategory.C_CERTIFICATE,
      customCategory: null,
      examName: 'NCC C Certificate Practical & Written 2026',
      examDate: new Date('2026-02-18T00:00:00Z'),
      certificateNumber: 'NCC/MH/C/2026/0189',
      result: CertificateResult.PASSED,
      issueDate: new Date('2026-05-01T00:00:00Z'),
      remarks: 'Bravo Grade',
    },
    {
      cadetIdx: 6,
      category: CertificateCategory.B_CERTIFICATE,
      customCategory: null,
      examName: 'NCC B Certificate Drill & Theory 2026',
      examDate: new Date('2026-03-22T00:00:00Z'),
      certificateNumber: null,
      result: CertificateResult.APPEARED,
      issueDate: null,
      remarks: 'Practical completed',
    },
    {
      cadetIdx: 7,
      category: CertificateCategory.OTHER,
      customCategory: 'RDC Merit',
      examName: 'Group Level RDC Merit Citation 2026',
      examDate: new Date('2026-11-12T00:00:00Z'),
      certificateNumber: 'NCC/MH/RDC/2026/0044',
      result: CertificateResult.PASSED,
      issueDate: new Date('2026-11-28T00:00:00Z'),
      remarks: 'Guard of Honour reserve squad',
    },
    {
      cadetIdx: 8,
      category: CertificateCategory.OTHER,
      customCategory: 'Weapon Training Excellence',
      examName: '0.22 Rifle Firing Proficiency Test 2026',
      examDate: new Date('2026-10-16T00:00:00Z'),
      certificateNumber: 'NCC/MH/WT/2026/0118',
      result: CertificateResult.PASSED,
      issueDate: new Date('2026-10-25T00:00:00Z'),
      remarks: '25m grouping distinction',
    },
    {
      cadetIdx: 9,
      category: CertificateCategory.OTHER,
      customCategory: 'Best Cadet Award',
      examName: 'Annual Best Cadet Assessment 2026',
      examDate: new Date('2026-11-20T00:00:00Z'),
      certificateNumber: null,
      result: CertificateResult.FAILED,
      issueDate: null,
      remarks: 'Missed final interview threshold by 2 marks',
    },
  ];

  for (const cs of certificateSeeds) {
    const cadet = seededCadets[cs.cadetIdx];
    if (!cadet) continue;
    const exists = await prisma.certificate.findFirst({
      where: {
        unitId: demoUnit.id,
        cadetId: cadet.id,
        examName: cs.examName,
      },
    });
    if (!exists) {
      await prisma.certificate.create({
        data: {
          unitId: demoUnit.id,
          cadetId: cadet.id,
          category: cs.category,
          customCategory: cs.customCategory,
          examName: cs.examName,
          examDate: cs.examDate,
          certificateNumber: cs.certificateNumber,
          result: cs.result,
          issueDate: cs.issueDate,
          remarks: cs.remarks,
        },
      });
    }
  }

  // Public & Internal Notices (10 notices)
  const noticeSeeds = [
    {
      title: 'NCC Enrollment & Orientation 2026-27',
      content:
        'First-year students interested in joining the Senior Division / Senior Wing Army NCC unit may attend the orientation parade at the Main Ground on Saturday at 07:00 AM.',
      category: 'Enrollment',
      status: NoticeStatus.PUBLISHED,
      isPinned: true,
      isPublic: true,
    },
    {
      title: 'C Certificate Examination Form Submission',
      content:
        'Eligible third-year cadets appearing for the upcoming NCC C Certificate examination must submit camp attendance certificates at the NCC office.',
      category: 'Examinations',
      status: NoticeStatus.PUBLISHED,
      isPinned: false,
      isPublic: true,
    },
    {
      title: 'Quartermaster Store Inventory Check (Internal)',
      content:
        'Internal schedule for rifle and uniform stock verification by unit operators this Friday afternoon.',
      category: 'Administration',
      status: NoticeStatus.PUBLISHED,
      isPinned: false,
      isPublic: false,
    },
    {
      title: 'CATC Medical Fitness Certificate Deadline',
      content:
        'All cadets nominated for the Combined Annual Training Camp must submit their medical fitness and indemnity forms by Wednesday 17:00 hrs.',
      category: 'Camps',
      status: NoticeStatus.PUBLISHED,
      isPinned: true,
      isPublic: true,
    },
    {
      title: 'Republic Day Guard of Honour Selection Trials',
      content:
        'Height, turnout, and squad drill selection trials for the Republic Day ceremonial contingent will be held on the Main Parade Ground.',
      category: 'Parade',
      status: NoticeStatus.PUBLISHED,
      isPinned: false,
      isPublic: true,
    },
    {
      title: 'Uniform Turnout & Haircut Inspection Order',
      content:
        'Strict adherence to NCC dress regulations (beret badge alignment, brass polish, DMS boots) is mandatory for all weekend parades.',
      category: 'Discipline',
      status: NoticeStatus.PUBLISHED,
      isPinned: false,
      isPublic: false,
    },
    {
      title: 'B Certificate Mock Written Examination',
      content:
        'A 100-mark mock theory test covering Common and Specialised Syllabus topics will be conducted in Lecture Hall 4.',
      category: 'Examinations',
      status: NoticeStatus.PUBLISHED,
      isPinned: false,
      isPublic: true,
    },
    {
      title: 'Blood Donation Camp Volunteer Duty Roster',
      content:
        'Assigned volunteers from SD Alpha and SW Bravo must report to the auditorium reception desk by 08:15 hrs in full uniform.',
      category: 'Social Service',
      status: NoticeStatus.PUBLISHED,
      isPinned: false,
      isPublic: true,
    },
    {
      title: 'Annual Firing Range Safety Briefing',
      content:
        'Mandatory range safety rules and dry-firing practice session scheduled prior to the Dighi range visit.',
      category: 'Training',
      status: NoticeStatus.SCHEDULED,
      isPinned: false,
      isPublic: false,
    },
    {
      title: 'Draft: Sahyadri Trekking Kit List (Pending Approval)',
      content:
        'Draft checklist of rucksack essentials, hydration packs, and trekking shoes for ANO review.',
      category: 'Camps',
      status: NoticeStatus.DRAFT,
      isPinned: false,
      isPublic: false,
    },
  ];
  for (const ns of noticeSeeds) {
    const exists = await prisma.notice.findFirst({ where: { unitId: demoUnit.id, title: ns.title } });
    if (!exists) {
      await prisma.notice.create({
        data: {
          unitId: demoUnit.id,
          title: ns.title,
          content: ns.content,
          category: ns.category,
          status: ns.status,
          isPinned: ns.isPinned,
          isPublic: ns.isPublic,
          publishAt: new Date(),
          createdByUserId: unitAdmin.id,
        },
      });
    }
  }

  // Unit Events (10 events)
  const eventSeeds = [
    {
      slug: 'republic-day-parade-2026',
      title: 'Republic Day Ceremonial Parade & Guard of Honour',
      category: 'Republic Day',
      eventDate: new Date('2026-01-26T08:00:00Z'),
      venue: 'Main Institutional Parade Ground, Pune',
      description:
        'Ceremonial flag hoisting, march-past contingent, and cultural parade led by SD and SW cadets.',
      reportSummary:
        '48 cadets participated in the ceremonial Guard of Honour and march past, earning commendation from the Principal and Commanding Officer.',
      outcomes: 'Best Contingent Trophy awarded to SD Army Alpha Platoon.',
      isPublic: true,
      isFeatured: true,
    },
    {
      slug: 'blood-donation-tree-plantation-2026',
      title: 'Mega Blood Donation & Tree Plantation Drive',
      category: 'Social Service',
      eventDate: new Date('2026-08-15T09:00:00Z'),
      venue: 'College Auditorium & Campus Avenue',
      description:
        'Community outreach initiative organized jointly with local civil hospital and eco-club.',
      reportSummary:
        'Collected 115 units of blood and planted 200 native saplings across the campus perimeter.',
      outcomes: 'Appreciation certificate from Pune Municipal Corporation.',
      isPublic: true,
      isFeatured: true,
    },
    {
      slug: 'ncc-day-drill-showcase-2026',
      title: 'NCC Raising Day Ceremonial Drill Showcase',
      category: 'NCC Day',
      eventDate: new Date('2026-11-22T07:30:00Z'),
      venue: 'Institutional Sports Complex',
      description:
        'Annual NCC Day celebration featuring rifle drill, tent-pitching demonstration, and alumni felicitation.',
      reportSummary:
        'Over 300 students and faculty witnessed the precision drill and disaster-response demo.',
      outcomes: 'Outstanding Unit Presentation Award.',
      isPublic: true,
      isFeatured: false,
    },
    {
      slug: 'independence-day-flag-hoisting-2026',
      title: 'Independence Day Parade & Patriotic Rally',
      category: 'National Day',
      eventDate: new Date('2026-08-15T07:30:00Z'),
      venue: 'Central Heritage Quad, Pune',
      description: 'Joint tri-service salutation parade and Tiranga march.',
      reportSummary: '54 cadets marched in synchronized 3-file formation.',
      outcomes: 'Zero turnout discrepancies noted during CO inspection.',
      isPublic: true,
      isFeatured: false,
    },
    {
      slug: 'swachh-bharat-river-cleanup-2026',
      title: 'Puneet Sagar & Mutha Riverbank Cleanup Drive',
      category: 'Social Service',
      eventDate: new Date('2026-09-18T06:45:00Z'),
      venue: 'Mutha Riverfront Stretch, Pune',
      description: 'Plastic waste collection and community awareness campaign.',
      reportSummary: 'Cleared over 320 kg of single-use plastics with 38 participating cadets.',
      outcomes: 'Featured in local civic bulletin.',
      isPublic: true,
      isFeatured: false,
    },
    {
      slug: 'international-yoga-day-2026',
      title: 'International Yoga Day Mass Protocol Session',
      category: 'Fitness & Wellness',
      eventDate: new Date('2026-06-21T06:30:00Z'),
      venue: 'Indoor Stadium Lawn',
      description: 'Common Yoga Protocol led by NCC PT instructors.',
      reportSummary: '140 students and NCC cadets completed the 45-minute sunrise session.',
      outcomes: '100% cadet participation achieved.',
      isPublic: true,
      isFeatured: false,
    },
    {
      slug: 'kargil-vijay-diwas-tribute-2026',
      title: 'Kargil Vijay Diwas Seminar & Martyr Tribute',
      category: 'Seminar',
      eventDate: new Date('2026-07-26T10:00:00Z'),
      venue: 'Main Auditorium, MIT Pune',
      description: 'Guest lecture by decorated war veterans and wreath-laying ceremony.',
      reportSummary: 'Interactive Q&A with SSB aspirants and motivational address.',
      outcomes: '22 cadets registered for SSB orientation cell.',
      isPublic: true,
      isFeatured: true,
    },
    {
      slug: 'traffic-safety-awareness-week-2026',
      title: 'Road Safety & Traffic Discipline Awareness Week',
      category: 'Community Outreach',
      eventDate: new Date('2026-10-05T09:00:00Z'),
      venue: 'Shivajinagar & FC Road Junctions',
      description: 'Assisted Pune Traffic Police in helmet and pedestrian safety drives.',
      reportSummary: '30 cadets deployed across 4 major campus junctions.',
      outcomes: 'Commendation letter from Traffic DCP office.',
      isPublic: true,
      isFeatured: false,
    },
    {
      slug: 'disaster-response-ndrf-workshop-2026',
      title: 'Urban Flood Rescue & First-Aid Workshop',
      category: 'Training',
      eventDate: new Date('2026-11-04T09:30:00Z'),
      venue: 'Civil Engineering Ground',
      description: 'Hands-on stretcher improvisation, CPR, and rope rescue drill.',
      reportSummary: 'Certified 35 cadets in basic emergency response.',
      outcomes: 'Unit quick-reaction team formed.',
      isPublic: false,
      isFeatured: false,
    },
    {
      slug: 'alumni-ssb-mentorship-conclave-2026',
      title: 'Commissioned Alumni SSB Mentorship Conclave',
      category: 'Mentorship',
      eventDate: new Date('2026-12-12T11:00:00Z'),
      venue: 'Conference Hall A',
      description: 'Mock GTO tasks, psychological test guidance, and interview prep.',
      reportSummary: '6 alumni officers mentored final-year C Certificate cadets.',
      outcomes: 'Follow-up weekly study group established.',
      isPublic: false,
      isFeatured: false,
    },
  ];

  for (const es of eventSeeds) {
    const exists = await prisma.event.findFirst({ where: { unitId: demoUnit.id, slug: es.slug } });
    if (!exists) {
      const ev = await prisma.event.create({
        data: {
          unitId: demoUnit.id,
          slug: es.slug,
          title: es.title,
          category: es.category,
          eventDate: es.eventDate,
          venue: es.venue,
          description: es.description,
          reportSummary: es.reportSummary,
          outcomes: es.outcomes,
          status: EventStatus.PUBLISHED,
          isPublic: es.isPublic,
          isFeatured: es.isFeatured,
          createdByUserId: unitAdmin.id,
        },
      });
      for (const sc of seededCadets.slice(0, 4)) {
        await prisma.eventParticipant.create({
          data: {
            unitId: demoUnit.id,
            eventId: ev.id,
            cadetId: sc.id,
            role: 'Contingent Member',
            attended: true,
          },
        });
      }
    }
  }

  // Achievements (10 achievements)
  const achievementSeeds = [
    {
      title: 'Best Cadet Gold Medal — Group Level RDC Selection',
      category: 'Competition',
      level: 'Group Level',
      awardingBody: 'NCC Group Headquarters Pune',
      achievedAt: new Date('2026-11-15T00:00:00Z'),
      description:
        'Recognized for excellence in drill, firing, and leadership during inter-battalion RDC selection camp.',
      cadetId: seededCadets[0]?.id ?? null,
      isFeatured: true,
    },
    {
      title: 'Best Institutional NCC Unit Rolling Trophy 2026',
      category: 'Institutional Recognition',
      level: 'Directorate Level',
      awardingBody: 'Maharashtra NCC Directorate',
      achievedAt: new Date('2026-10-02T00:00:00Z'),
      description:
        'Awarded for 96% C-Certificate pass percentage and exemplary social service hours.',
      cadetId: null,
      isFeatured: true,
    },
    {
      title: 'Silver Medal — Inter-Unit .22 Rifle Firing',
      category: 'Camp Achievement',
      level: 'Battalion Level',
      awardingBody: '1 Maharashtra Bn NCC',
      achievedAt: new Date('2026-10-18T00:00:00Z'),
      description: 'Secured second place in 25m grouping and snap shooting at ATC Pune.',
      cadetId: seededCadets[1]?.id ?? null,
      isFeatured: true,
    },
    {
      title: 'First Place — Squad Drill Competition',
      category: 'Parade & Drill',
      level: 'Group Level',
      awardingBody: 'NCC Group Headquarters Pune',
      achievedAt: new Date('2026-09-20T00:00:00Z'),
      description: 'Won best turn-out and synchronized arms drill among 12 competing colleges.',
      cadetId: seededCadets[2]?.id ?? null,
      isFeatured: false,
    },
    {
      title: 'Best Social Outreach Contingent Citation',
      category: 'Community Service',
      level: 'Municipal Level',
      awardingBody: 'Pune Municipal Corporation',
      achievedAt: new Date('2026-08-22T00:00:00Z'),
      description: 'Recognized for 115 blood units donated and 200 trees planted.',
      cadetId: null,
      isFeatured: false,
    },
    {
      title: 'Gold Medal — Obstacle Course Timing (SW)',
      category: 'Camp Achievement',
      level: 'Battalion Level',
      awardingBody: '1 Maharashtra Bn NCC',
      achievedAt: new Date('2026-10-16T00:00:00Z'),
      description: 'Completed 10-obstacle standard course in record battalion timing.',
      cadetId: seededCadets[3]?.id ?? null,
      isFeatured: false,
    },
    {
      title: 'Map Reading & Night Navigation Top Scorer',
      category: 'Training',
      level: 'Battalion Level',
      awardingBody: '1 Maharashtra Bn NCC',
      achievedAt: new Date('2026-10-17T00:00:00Z'),
      description: 'Scored 98/100 in prismatic compass bearing and grid reference assessment.',
      cadetId: seededCadets[4]?.id ?? null,
      isFeatured: false,
    },
    {
      title: 'Best Line Area & Tent Pitching Award',
      category: 'Camp Achievement',
      level: 'Group Level',
      awardingBody: 'CATC Pune',
      achievedAt: new Date('2026-06-14T00:00:00Z'),
      description: 'Highest daily inspection marks across all 10 camp days.',
      cadetId: seededCadets[5]?.id ?? null,
      isFeatured: false,
    },
    {
      title: 'Cultural Flag Area Presentation Trophy',
      category: 'Cultural',
      level: 'Directorate Level',
      awardingBody: 'Maharashtra NCC Directorate',
      achievedAt: new Date('2026-11-10T00:00:00Z'),
      description: 'Awarded for heritage briefing and state pavilion design at NIC.',
      cadetId: seededCadets[7]?.id ?? null,
      isFeatured: false,
    },
    {
      title: 'Zero-Absenteeism Platoon Banner 2026',
      category: 'Unit Discipline',
      level: 'Unit Level',
      awardingBody: 'MIT Pune NCC Unit',
      achievedAt: new Date('2026-12-01T00:00:00Z'),
      description: 'Recognized for highest quarterly parade turnout across all divisions.',
      cadetId: null,
      isFeatured: false,
    },
  ];
  for (const ach of achievementSeeds) {
    const exists = await prisma.unitAchievement.findFirst({
      where: { unitId: demoUnit.id, title: ach.title },
    });
    if (!exists) {
      await prisma.unitAchievement.create({
        data: {
          unitId: demoUnit.id,
          cadetId: ach.cadetId,
          title: ach.title,
          category: ach.category,
          level: ach.level,
          awardingBody: ach.awardingBody,
          achievedAt: ach.achievedAt,
          description: ach.description,
          isPublic: true,
          isFeatured: ach.isFeatured,
        },
      });
    }
  }

  // Gallery Albums & Sample PNG Images (10 albums)
  const gallerySeeds = [
    {
      slug: 'republic-day-ceremonial-2026',
      title: 'Republic Day Ceremonial Parade 2026',
      category: 'Parade',
      description: 'Guard of Honour, flag hoisting, and march-past contingent highlights.',
      eventDate: new Date('2026-01-26T00:00:00Z'),
      isPublic: true,
      isFeatured: true,
      images: [
        { key: 'rdc-guard.png', caption: 'Guard of Honour inspection at Main Ground', rgb: [15, 32, 61] as [number, number, number], stripe: [217, 119, 6] as [number, number, number] },
        { key: 'rdc-march.png', caption: 'SD & SW combined march-past contingent', rgb: [29, 55, 102] as [number, number, number], stripe: [185, 28, 28] as [number, number, number] },
        { key: 'rdc-salute.png', caption: 'National Flag salutation & anthem', rgb: [19, 45, 88] as [number, number, number], stripe: [234, 88, 12] as [number, number, number] },
      ],
    },
    {
      slug: 'atc-pune-training-2026',
      title: 'Annual Training Camp (ATC) Pune',
      category: 'Camps',
      description: 'Field craft, map reading, and obstacle training snapshots.',
      eventDate: new Date('2026-10-15T00:00:00Z'),
      isPublic: true,
      isFeatured: true,
      images: [
        { key: 'atc-field.png', caption: 'Map reading & compass navigation exercise', rgb: [21, 43, 82] as [number, number, number], stripe: [2, 132, 199] as [number, number, number] },
        { key: 'atc-drill.png', caption: 'Morning PT and squad drill session', rgb: [9, 21, 41] as [number, number, number], stripe: [245, 158, 11] as [number, number, number] },
      ],
    },
    {
      slug: 'blood-donation-drive-2026',
      title: 'Mega Blood Donation & Tree Plantation',
      category: 'Social Service',
      description: 'Community health camp and 200-sapling campus green drive.',
      eventDate: new Date('2026-08-15T00:00:00Z'),
      isPublic: true,
      isFeatured: true,
      images: [
        { key: 'blood-camp.png', caption: 'Volunteer registration desk at auditorium', rgb: [127, 29, 29] as [number, number, number], stripe: [234, 88, 12] as [number, number, number] },
        { key: 'tree-drive.png', caption: 'Sapling plantation along campus perimeter', rgb: [20, 83, 45] as [number, number, number], stripe: [16, 185, 129] as [number, number, number] },
      ],
    },
    {
      slug: 'weapon-training-range-2026',
      title: '.22 Rifle Firing & Range Practice',
      category: 'Training',
      description: 'Grouping and snap-shooting practice at Dighi Firing Range.',
      eventDate: new Date('2026-09-12T00:00:00Z'),
      isPublic: true,
      isFeatured: false,
      images: [
        { key: 'wt-firing.png', caption: 'Prone firing position briefing by PI staff', rgb: [30, 41, 59] as [number, number, number], stripe: [217, 119, 6] as [number, number, number] },
        { key: 'wt-target.png', caption: 'Target sheet inspection and scoring', rgb: [15, 23, 42] as [number, number, number], stripe: [56, 189, 248] as [number, number, number] },
      ],
    },
    {
      slug: 'ncc-raising-day-2026',
      title: 'NCC Raising Day Ceremonial Showcase',
      category: 'Events',
      description: 'Rifle drill display, tent pitching, and alumni felicitation.',
      eventDate: new Date('2026-11-22T00:00:00Z'),
      isPublic: true,
      isFeatured: false,
      images: [
        { key: 'ncc-day-1.png', caption: 'Ceremonial rifle drill display', rgb: [15, 32, 61] as [number, number, number], stripe: [234, 88, 12] as [number, number, number] },
        { key: 'ncc-day-2.png', caption: 'Alumni officers addressing cadets', rgb: [39, 70, 126] as [number, number, number], stripe: [245, 158, 11] as [number, number, number] },
      ],
    },
    {
      slug: 'group-awards-felicitation-2026',
      title: 'Group & Directorate Awards Felicitation',
      category: 'Awards',
      description: 'Best Cadet gold medalists and Rolling Trophy presentation.',
      eventDate: new Date('2026-11-28T00:00:00Z'),
      isPublic: true,
      isFeatured: true,
      images: [
        { key: 'awards-1.png', caption: 'Rolling Trophy received by ANO & SUO', rgb: [120, 53, 15] as [number, number, number], stripe: [245, 158, 11] as [number, number, number] },
        { key: 'awards-2.png', caption: 'Medal winners group photograph', rgb: [15, 32, 61] as [number, number, number], stripe: [16, 185, 129] as [number, number, number] },
      ],
    },
    {
      slug: 'yoga-day-wellness-2026',
      title: 'International Yoga Day Morning Protocol',
      category: 'Events',
      description: 'Mass sunrise yoga and pranayama session on campus lawn.',
      eventDate: new Date('2026-06-21T00:00:00Z'),
      isPublic: true,
      isFeatured: false,
      images: [
        { key: 'yoga-1.png', caption: 'Surya Namaskar formation by SD & SW wings', rgb: [13, 148, 136] as [number, number, number], stripe: [251, 191, 36] as [number, number, number] },
        { key: 'yoga-2.png', caption: 'Guided meditation & breathing drill', rgb: [17, 94, 89] as [number, number, number], stripe: [52, 211, 153] as [number, number, number] },
      ],
    },
    {
      slug: 'puneet-sagar-river-drive-2026',
      title: 'Puneet Sagar Riverfront Cleanup',
      category: 'Social Service',
      description: 'Waterfront cleanliness and eco-awareness campaign.',
      eventDate: new Date('2026-09-18T00:00:00Z'),
      isPublic: true,
      isFeatured: false,
      images: [
        { key: 'puneet-1.png', caption: 'Plastic collection drive along Mutha bank', rgb: [3, 105, 161] as [number, number, number], stripe: [16, 185, 129] as [number, number, number] },
        { key: 'puneet-2.png', caption: 'Awareness pledge with civic volunteers', rgb: [12, 74, 110] as [number, number, number], stripe: [245, 158, 11] as [number, number, number] },
      ],
    },
    {
      slug: 'obstacle-course-trials-2026',
      title: 'TSC Obstacle Course Conditioning (Draft)',
      category: 'Training',
      description: 'Internal conditioning snapshots awaiting caption review.',
      eventDate: new Date('2026-12-05T00:00:00Z'),
      isPublic: false,
      isFeatured: false,
      images: [
        { key: 'obs-1.png', caption: 'High wall and double ditch practice', rgb: [51, 65, 85] as [number, number, number], stripe: [234, 88, 12] as [number, number, number] },
      ],
    },
    {
      slug: 'sahyadri-trek-recce-2026',
      title: 'Sahyadri Trekking Recce & Briefing (Draft)',
      category: 'Camps',
      description: 'Advance team route reconnaissance snapshots.',
      eventDate: new Date('2026-12-10T00:00:00Z'),
      isPublic: false,
      isFeatured: false,
      images: [
        { key: 'trek-1.png', caption: 'Base camp ridge trail check', rgb: [30, 58, 138] as [number, number, number], stripe: [34, 197, 94] as [number, number, number] },
      ],
    },
  ];

  for (const gs of gallerySeeds) {
    let album = await prisma.galleryAlbum.findFirst({
      where: { unitId: demoUnit.id, slug: gs.slug },
    });
    if (!album) {
      album = await prisma.galleryAlbum.create({
        data: {
          unitId: demoUnit.id,
          slug: gs.slug,
          title: gs.title,
          category: gs.category,
          description: gs.description,
          eventDate: gs.eventDate,
          isPublic: gs.isPublic,
          isFeatured: gs.isFeatured,
          createdByUserId: unitAdmin.id,
        },
      });
    }
    const existingImages = await prisma.galleryImage.count({ where: { albumId: album.id } });
    if (existingImages === 0) {
      for (let i = 0; i < gs.images.length; i += 1) {
        const imgSpec = gs.images[i];
        const fileMeta = await ensureSeededFile({
          unitId: demoUnit.id,
          objectKey: `units/${demoUnit.id}/gallery/seed-${imgSpec.key}`,
          originalName: imgSpec.key,
          mimeType: 'image/png',
          buffer: createSamplePng(480, 320, imgSpec.rgb, imgSpec.stripe),
          uploadedByUserId: unitAdmin.id,
          isPublic: true,
        });
        await prisma.galleryImage.create({
          data: {
            unitId: demoUnit.id,
            albumId: album.id,
            fileMetadataId: fileMeta.id,
            caption: imgSpec.caption,
            sortOrder: i,
            isPublic: true,
          },
        });
        if (i === 0 && !album.coverImageFileId) {
          await prisma.galleryAlbum.update({
            where: { id: album.id },
            data: { coverImageFileId: fileMeta.id },
          });
        }
      }
    }
  }

  // Public & Internal Study Materials (10 PDF handbooks)
  const studySeeds = [
    {
      key: 'ncc-drill-manual-2026.pdf',
      title: 'NCC Foot & Arms Drill Handbook',
      category: 'Drill',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.B_CERTIFICATE,
      description: 'Complete commands, saluting rules, and squad drill formations for B & C Certificate exams.',
      isPublic: true,
    },
    {
      key: 'ncc-c-cert-prep-guide.pdf',
      title: 'C Certificate Common & Special Syllabus Notes',
      category: 'C Certificate Preparation',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.C_CERTIFICATE,
      description: 'Summary notes on Map Reading, Field Craft, Weapon Training, and Leadership.',
      isPublic: true,
    },
    {
      key: 'map-reading-compass-workbook.pdf',
      title: 'Map Reading & Prismatic Compass Workbook',
      category: 'Map Reading',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.B_CERTIFICATE,
      description: 'Grid references, bearings, contour lines, and night march chart exercises.',
      isPublic: true,
    },
    {
      key: 'weapon-training-safety-manual.pdf',
      title: '0.22 Rifle & SLR Weapon Training Notes',
      category: 'Weapon Training',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.C_CERTIFICATE,
      description: 'Characteristics, stripping, assembling, and firing range safety procedures.',
      isPublic: true,
    },
    {
      key: 'field-craft-battle-craft-guide.pdf',
      title: 'Field Craft & Battle Craft Tactical Primer',
      category: 'Field Craft',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.C_CERTIFICATE,
      description: 'Judging distance, camouflage, section formations, and field signals.',
      isPublic: true,
    },
    {
      key: 'disaster-management-first-aid.pdf',
      title: 'Civil Defence, Disaster Response & First Aid',
      category: 'Disaster Management',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.A_CERTIFICATE,
      description: 'Firefighting, flood rescue drills, bandages, and casualty evacuation.',
      isPublic: true,
    },
    {
      key: 'leadership-personality-ssb.pdf',
      title: 'Leadership Traits & SSB Orientation Guide',
      category: 'Leadership',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.C_CERTIFICATE,
      description: 'Officer-like qualities, group discussion tips, and lecturette topics.',
      isPublic: true,
    },
    {
      key: 'national-integration-heritage.pdf',
      title: 'National Integration & Armed Forces History',
      category: 'General Awareness',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.B_CERTIFICATE,
      description: 'Indian Armed Forces ranks, gallantry awards, and constitutional duties.',
      isPublic: true,
    },
    {
      key: 'health-hygiene-camp-manual.pdf',
      title: 'Health, Hygiene & Camp Sanitation Standards',
      category: 'Health & Hygiene',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.B_CERTIFICATE,
      description: 'Camp water purification, nutrition, and preventive medicine notes.',
      isPublic: true,
    },
    {
      key: 'b-cert-question-bank-2026.pdf',
      title: 'B Certificate Solved Question Bank (Internal)',
      category: 'Examinations',
      wing: NccWing.ARMY,
      certificateLevel: CertificateCategory.B_CERTIFICATE,
      description: 'Practice MCQs and viva questions for internal mock evaluations.',
      isPublic: false,
    },
  ];
  for (const sm of studySeeds) {
    const exists = await prisma.studyMaterial.findFirst({
      where: { unitId: demoUnit.id, title: sm.title },
    });
    if (!exists) {
      const fileMeta = await ensureSeededFile({
        unitId: demoUnit.id,
        objectKey: `units/${demoUnit.id}/library/seed-${sm.key}`,
        originalName: sm.key,
        mimeType: 'application/pdf',
        buffer: createSimplePdfBuffer(sm.title, sm.description),
        uploadedByUserId: unitAdmin.id,
        isPublic: sm.isPublic,
      });
      await prisma.studyMaterial.create({
        data: {
          unitId: demoUnit.id,
          title: sm.title,
          description: sm.description,
          category: sm.category,
          wing: sm.wing,
          certificateLevel: sm.certificateLevel,
          fileMetadataId: fileMeta.id,
          isPublic: sm.isPublic,
          isFeatured: sm.isPublic,
          uploadedByUserId: unitAdmin.id,
        },
      });
    }
  }

  // Sample visitor contact inquiries (10 entries)
  const contactSeeds = [
    {
      visitorName: 'Tanvi Deshpande',
      visitorEmail: 'tanvi.student@mitpune.edu.in',
      subject: 'First-Year Enrollment Query',
      message: 'Hello Sir, I am a first-year B.Tech student and would like to know the physical fitness test schedule for NCC selection.',
      status: ContactSubmissionStatus.NEW,
    },
    {
      visitorName: 'Omkar Kulkarni',
      visitorEmail: 'omkar.k@mitpune.edu.in',
      subject: 'Transfer NOC from Junior Division',
      message: 'I hold an A Certificate from my junior college and want to enroll in SD Army Alpha.',
      status: ContactSubmissionStatus.READ,
    },
    {
      visitorName: 'Riya Sharma',
      visitorEmail: 'riya.sharma@mitpune.edu.in',
      subject: 'SW Wing Selection Height Criteria',
      message: 'Could you please confirm the reporting time and documents needed for Saturday orientation?',
      status: ContactSubmissionStatus.REPLIED,
    },
    {
      visitorName: 'Prof. Arvind Gokhale',
      visitorEmail: 'nss.coord@mitpune.edu.in',
      subject: 'Joint Blood Donation Camp Coordination',
      message: 'Requesting NCC cadet volunteers for auditorium logistics on 15th August.',
      status: ContactSubmissionStatus.REPLIED,
    },
    {
      visitorName: 'Saurabh Jagtap',
      visitorEmail: 'saurabh.j@alumni.mitpune.edu.in',
      subject: 'C Certificate Verification Request',
      message: 'Need verification of my 2024 C Certificate serial number for SSB documentation.',
      status: ContactSubmissionStatus.NEW,
    },
    {
      visitorName: 'Neha Patwardhan',
      visitorEmail: 'neha.p@mitpune.edu.in',
      subject: 'Study Material Access Inquiry',
      message: 'Where can newly enrolled cadets download the Map Reading workbook?',
      status: ContactSubmissionStatus.ARCHIVED,
    },
    {
      visitorName: 'Karan Malhotra',
      visitorEmail: 'karan.m@mitpune.edu.in',
      subject: 'RDC Cultural Contingent Audition',
      message: 'Interested in participating in the cultural team trials for Group RDC selection.',
      status: ContactSubmissionStatus.NEW,
    },
    {
      visitorName: 'Dr. Meenal Joshi',
      visitorEmail: 'dean.students@mitpune.edu.in',
      subject: 'Convocation Guard of Honour Request',
      message: 'Inviting a 16-cadet ceremonial squad for the annual convocation next month.',
      status: ContactSubmissionStatus.READ,
    },
    {
      visitorName: 'Yashwant Bhosale',
      visitorEmail: 'yashwant.b@pune.org',
      subject: 'Tree Plantation Sapling Sponsorship',
      message: 'Our rotary club can sponsor 150 native saplings for your upcoming eco drive.',
      status: ContactSubmissionStatus.REPLIED,
    },
    {
      visitorName: 'Anjali Rane',
      visitorEmail: 'anjali.rane@mitpune.edu.in',
      subject: 'Attendance Exemption for Inter-University Athletics',
      message: 'Submitting sports federation letter for two missed Sunday parades.',
      status: ContactSubmissionStatus.NEW,
    },
  ];
  for (const cs of contactSeeds) {
    const exists = await prisma.contactSubmission.findFirst({
      where: { unitId: demoUnit.id, visitorEmail: cs.visitorEmail, subject: cs.subject },
    });
    if (!exists) {
      await prisma.contactSubmission.create({
        data: {
          unitId: demoUnit.id,
          visitorName: cs.visitorName,
          visitorEmail: cs.visitorEmail,
          subject: cs.subject,
          message: cs.message,
          status: cs.status,
        },
      });
    }
  }

  // Billing Invoices & Payments (10 records for demoUnit)
  for (let i = 1; i <= 10; i += 1) {
    const invoiceNumber = `INV-2026-${String(i).padStart(4, '0')}`;
    const issuedAt = new Date();
    issuedAt.setMonth(issuedAt.getMonth() - (10 - i));
    const isPaid = i <= 8;
    const status = isPaid ? InvoiceStatus.PAID : i === 9 ? InvoiceStatus.ISSUED : InvoiceStatus.OVERDUE;
    const amountInPaise = i % 2 === 0 ? 199900 : 99900;
    const taxInPaise = Math.round(amountInPaise * 0.18);
    const totalInPaise = amountInPaise + taxInPaise;

    const invoice = await prisma.invoice.upsert({
      where: { invoiceNumber },
      update: {},
      create: {
        unitId: demoUnit.id,
        subscriptionId: demoSubscription.id,
        invoiceNumber,
        amountInPaise,
        taxInPaise,
        totalInPaise,
        status,
        issuedAt,
        paidAt: isPaid ? issuedAt : null,
      },
    });

    const orderId = `order_demo_2026_${String(i).padStart(4, '0')}`;
    await prisma.payment.upsert({
      where: { razorpayOrderId: orderId },
      update: {},
      create: {
        unitId: demoUnit.id,
        subscriptionId: demoSubscription.id,
        invoiceId: invoice.id,
        razorpayOrderId: orderId,
        razorpayPaymentId: isPaid ? `pay_demo_2026_${String(i).padStart(4, '0')}` : null,
        amountInPaise: totalInPaise,
        currency: 'INR',
        status: isPaid ? PaymentStatus.CAPTURED : i === 9 ? PaymentStatus.CREATED : PaymentStatus.FAILED,
        paidAt: isPaid ? issuedAt : null,
        createdAt: issuedAt,
      },
    });
  }

  // Support Tickets (10 tickets)
  const ticketSeeds = [
    { subject: 'Increase storage quota for RDC photo archives', category: 'Billing & Storage', priority: TicketPriority.HIGH, status: TicketStatus.OPEN },
    { subject: 'Custom domain DNS verification check for ncc.mitpune.edu.in', category: 'Website & Domains', priority: TicketPriority.MEDIUM, status: TicketStatus.IN_PROGRESS },
    { subject: 'Bulk import format clarification for 120 first-year cadets', category: 'Cadets', priority: TicketPriority.LOW, status: TicketStatus.RESOLVED },
    { subject: 'Exported attendance PDF logo alignment inquiry', category: 'Reports', priority: TicketPriority.LOW, status: TicketStatus.CLOSED },
    { subject: 'Requesting slug change preview window extension', category: 'Website & Domains', priority: TicketPriority.MEDIUM, status: TicketStatus.OPEN },
    { subject: 'Operator permission scoping for newly appointed SUO', category: 'Access & RBAC', priority: TicketPriority.HIGH, status: TicketStatus.RESOLVED },
    { subject: 'GST invoice billing address update', category: 'Billing & Storage', priority: TicketPriority.MEDIUM, status: TicketStatus.CLOSED },
    { subject: 'Cadet transfer record from 2 Maharashtra Bn', category: 'Cadets', priority: TicketPriority.URGENT, status: TicketStatus.IN_PROGRESS },
    { subject: 'Study library PDF upload size query', category: 'Study Library', priority: TicketPriority.LOW, status: TicketStatus.RESOLVED },
    { subject: 'Annual camp certificate template feedback', category: 'Camps & Certificates', priority: TicketPriority.MEDIUM, status: TicketStatus.OPEN },
  ];
  for (const ts of ticketSeeds) {
    const exists = await prisma.supportTicket.findFirst({
      where: { unitId: demoUnit.id, subject: ts.subject },
    });
    if (!exists) {
      const resolved = ts.status === TicketStatus.RESOLVED || ts.status === TicketStatus.CLOSED;
      await prisma.supportTicket.create({
        data: {
          unitId: demoUnit.id,
          createdByUserId: unitAdmin.id,
          subject: ts.subject,
          description: `Support request logged by ${demoUnit.name}: ${ts.subject}.`,
          category: ts.category,
          priority: ts.priority,
          status: ts.status,
          resolvedByUserId: resolved ? superAdmin.id : null,
          resolvedAt: resolved ? new Date() : null,
        },
      });
    }
  }

  // Audit Logs (ensure at least 10 entries)
  const existingAuditCount = await prisma.auditLog.count();
  if (existingAuditCount < 10) {
    const auditSeeds = [
      { action: 'UNIT_APPROVED', entityType: 'Unit', entityId: demoUnit.id, actorUserId: superAdmin.id },
      { action: 'SUBSCRIPTION_ACTIVATED', entityType: 'Subscription', entityId: demoSubscription.id, actorUserId: unitAdmin.id },
      { action: 'WEBSITE_PUBLISHED', entityType: 'UnitWebsite', entityId: demoUnit.id, actorUserId: unitAdmin.id },
      { action: 'OPERATOR_CREATED', entityType: 'User', entityId: unitOperator.id, actorUserId: unitAdmin.id },
      { action: 'CADET_ENROLLED', entityType: 'Cadet', entityId: seededCadets[0]?.id ?? null, actorUserId: unitAdmin.id },
      { action: 'ATTENDANCE_MARKED', entityType: 'ParadeSession', entityId: null, actorUserId: unitAdmin.id },
      { action: 'CAMP_CREATED', entityType: 'Camp', entityId: null, actorUserId: unitAdmin.id },
      { action: 'CERTIFICATE_ISSUED', entityType: 'Certificate', entityId: null, actorUserId: unitAdmin.id },
      { action: 'GALLERY_ALBUM_PUBLISHED', entityType: 'GalleryAlbum', entityId: null, actorUserId: unitAdmin.id },
      { action: 'INVOICE_PAID', entityType: 'Invoice', entityId: null, actorUserId: unitAdmin.id },
    ];
    for (const al of auditSeeds) {
      await prisma.auditLog.create({
        data: {
          unitId: demoUnit.id,
          actorUserId: al.actorUserId,
          action: al.action,
          entityType: al.entityType,
          entityId: al.entityId,
          metadata: { seeded: true },
        },
      });
    }
  }

  // Second independent Naval NCC Unit + 8 additional NCC Units (10 total units in platform)
  const extraUnits = [
    {
      name: '2 Goa Naval Unit NCC',
      slug: '2-goa-naval-ncc-unit',
      institutionName: 'Goa Institute of Marine Sciences, Panaji',
      wing: NccWing.NAVAL,
      unitType: 'Senior Division / Senior Wing Naval',
      address: 'Dona Paula Marine Campus',
      city: 'Panaji',
      state: 'Goa',
      pinCode: '403004',
      officialEmail: 'ncc.naval@gims.edu.in',
      contactNumber: '+91-832-2450000',
      anoName: 'Sub Lt. Vikram Naik',
      status: UnitStatus.APPROVED,
      publicPortalEnabled: true,
      templateKey: 'modern-slate',
    },
    {
      name: '3 Karnataka Air Squadron NCC',
      slug: '3-karnataka-air-sqn-ncc',
      institutionName: 'Bengaluru Institute of Aerospace Tech',
      wing: NccWing.AIR,
      unitType: 'Senior Division / Senior Wing Air',
      address: 'Yelahanka Airfield Road',
      city: 'Bengaluru',
      state: 'Karnataka',
      pinCode: '560064',
      officialEmail: 'ncc.air@biat.edu.in',
      contactNumber: '+91-80-28460011',
      anoName: 'Fg Offr. Karthik Hegde',
      status: UnitStatus.APPROVED,
      publicPortalEnabled: true,
      templateKey: 'air-azure',
    },
    {
      name: '7 Delhi Battalion NCC',
      slug: '7-delhi-bn-ncc',
      institutionName: 'North Campus College of Arts & Science',
      wing: NccWing.ARMY,
      unitType: 'Senior Division / Senior Wing',
      address: 'University Enclave',
      city: 'New Delhi',
      state: 'Delhi',
      pinCode: '110007',
      officialEmail: 'ncc.unit@nccas.du.ac.in',
      contactNumber: '+91-11-27660022',
      anoName: 'Maj. Sandeep Chhabra',
      status: UnitStatus.APPROVED,
      publicPortalEnabled: false,
      templateKey: 'heritage-crest',
    },
    {
      name: '1 Tamil Nadu Naval Unit NCC',
      slug: '1-tn-naval-ncc',
      institutionName: 'Madras Coastal Engineering College',
      wing: NccWing.NAVAL,
      unitType: 'Senior Division Naval',
      address: 'Marina East Road',
      city: 'Chennai',
      state: 'Tamil Nadu',
      pinCode: '600005',
      officialEmail: 'naval.ncc@mcec.edu.in',
      contactNumber: '+91-44-28440033',
      anoName: 'Lt. Cdr. Aravind Subramanian',
      status: UnitStatus.PENDING,
      publicPortalEnabled: false,
      templateKey: 'naval-cobalt',
    },
    {
      name: '4 Gujarat Air Squadron NCC',
      slug: '4-gujarat-air-ncc',
      institutionName: 'Vadodara Polytechnic & Science Academy',
      wing: NccWing.AIR,
      unitType: 'Junior Division / Junior Wing Air',
      address: 'Sayajigunj Campus',
      city: 'Vadodara',
      state: 'Gujarat',
      pinCode: '390005',
      officialEmail: 'air.ncc@vpsa.edu.in',
      contactNumber: '+91-265-2790044',
      anoName: 'CTO Hitesh Patel',
      status: UnitStatus.PENDING,
      publicPortalEnabled: false,
      templateKey: 'air-azure',
    },
    {
      name: '9 Punjab Battalion NCC',
      slug: '9-punjab-bn-ncc',
      institutionName: 'Amritsar Khalsa Senior College',
      wing: NccWing.ARMY,
      unitType: 'Senior Division Army',
      address: 'GT Road Campus',
      city: 'Amritsar',
      state: 'Punjab',
      pinCode: '143001',
      officialEmail: 'ncc@aksc.edu.in',
      contactNumber: '+91-183-2250055',
      anoName: 'Capt. Harpreet Gill',
      status: UnitStatus.APPROVED,
      publicPortalEnabled: true,
      templateKey: 'army-crimson',
    },
    {
      name: '5 Kerala Naval Unit NCC',
      slug: '5-kerala-naval-ncc',
      institutionName: 'Kochi Maritime Academy',
      wing: NccWing.NAVAL,
      unitType: 'Senior Wing Naval',
      address: 'Willingdon Island Road',
      city: 'Kochi',
      state: 'Kerala',
      pinCode: '682003',
      officialEmail: 'ncc@kma.edu.in',
      contactNumber: '+91-484-2660066',
      anoName: 'Sub Lt. Meenakshi Menon',
      status: UnitStatus.PENDING,
      publicPortalEnabled: false,
      templateKey: 'naval-cobalt',
    },
    {
      name: '12 Rajasthan Girls Bn NCC',
      slug: '12-rajasthan-girls-ncc',
      institutionName: 'Jaipur Maharani Arts College',
      wing: NccWing.ARMY,
      unitType: 'Senior Wing Girls',
      address: 'Tonk Road Campus',
      city: 'Jaipur',
      state: 'Rajasthan',
      pinCode: '302015',
      officialEmail: 'ncc.sw@jmac.edu.in',
      contactNumber: '+91-141-2700077',
      anoName: 'Lt. Gayatri Rathore',
      status: UnitStatus.SUSPENDED,
      publicPortalEnabled: false,
      templateKey: 'classic-navy',
    },
    {
      name: '2 West Bengal Air Sqn NCC',
      slug: '2-wb-air-ncc',
      institutionName: 'Kolkata Heritage Technical School',
      wing: NccWing.AIR,
      unitType: 'Junior Division Air',
      address: 'Salt Lake Sector V',
      city: 'Kolkata',
      state: 'West Bengal',
      pinCode: '700091',
      officialEmail: 'ncc@khts.edu.in',
      contactNumber: '+91-33-23570088',
      anoName: 'CTO Subhojit Sen',
      status: UnitStatus.REJECTED,
      publicPortalEnabled: false,
      templateKey: 'classic-navy',
    },
  ];

  for (const eu of extraUnits) {
    const unitRecord = await prisma.unit.upsert({
      where: { slug: eu.slug },
      update: {},
      create: {
        name: eu.name,
        slug: eu.slug,
        institutionName: eu.institutionName,
        wing: eu.wing,
        unitType: eu.unitType,
        address: eu.address,
        city: eu.city,
        state: eu.state,
        pinCode: eu.pinCode,
        officialEmail: eu.officialEmail,
        contactNumber: eu.contactNumber,
        anoName: eu.anoName,
        status: eu.status,
        publicPortalEnabled: eu.publicPortalEnabled,
      },
    });

    const existingVer = await prisma.unitVerification.findFirst({ where: { unitId: unitRecord.id } });
    if (!existingVer) {
      await prisma.unitVerification.create({
        data: {
          unitId: unitRecord.id,
          submittedByName: eu.anoName,
          submittedByEmail: eu.officialEmail,
          status:
            eu.status === UnitStatus.APPROVED
              ? VerificationStatus.APPROVED
              : eu.status === UnitStatus.REJECTED
                ? VerificationStatus.REJECTED
                : VerificationStatus.PENDING,
          reviewedByUserId: eu.status === UnitStatus.PENDING ? null : superAdmin.id,
          reviewedAt: eu.status === UnitStatus.PENDING ? null : new Date(),
          remarks:
            eu.status === UnitStatus.REJECTED
              ? 'Incomplete institution authorization letterhead'
              : eu.status === UnitStatus.APPROVED
                ? 'Verified institution authorization letter'
                : null,
        },
      });
    }

    await prisma.unitWebsite.upsert({
      where: { unitId: unitRecord.id },
      update: {},
      create: {
        unitId: unitRecord.id,
        status: eu.publicPortalEnabled ? WebsiteStatus.PUBLISHED : WebsiteStatus.DRAFT,
        templateKey: eu.templateKey,
        siteTitle: eu.name,
        tagline: `Unity and Discipline · ${eu.city}`,
        welcomeMessage: `Official digital portal of ${eu.name} at ${eu.institutionName}.`,
        aboutIntro: `Training NCC cadets in ${eu.wing} Wing leadership, drill, and social service.`,
        anoProfileName: eu.anoName,
        showAnoProfile: true,
        publicEmail: eu.officialEmail,
        publicPhone: eu.contactNumber,
        publicAddress: `${eu.address}, ${eu.city}, ${eu.state} - ${eu.pinCode}`,
        cadetDirectoryEnabled: true,
        publishedAt: eu.publicPortalEnabled ? new Date() : null,
        navigationConfig: [
          { key: 'home', label: 'Home', enabled: true, order: 1 },
          { key: 'about', label: 'About Us', enabled: true, order: 2 },
          { key: 'cadets', label: 'Cadets', enabled: true, order: 3 },
          { key: 'gallery', label: 'Gallery', enabled: true, order: 4 },
          { key: 'study-materials', label: 'Study Materials', enabled: true, order: 5 },
          { key: 'events', label: 'Events & Reports', enabled: true, order: 6 },
          { key: 'notices', label: 'Notices', enabled: true, order: 7 },
          { key: 'achievements', label: 'Achievements', enabled: true, order: 8 },
          { key: 'contact', label: 'Contact Us', enabled: true, order: 9 },
        ],
      },
    });
  }

  console.log('Seed completed successfully.');
}

main()
  .catch((error) => {
    console.error('Seed failed:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
