import { Sequelize, DataTypes, Model, type InferAttributes, type InferCreationAttributes, type CreationOptional } from 'sequelize';
import { config } from './config';

export const sequelize = new Sequelize(config.databaseUrl, {
  dialect: 'postgres',
  logging: false,
});

export class Admin extends Model<InferAttributes<Admin>, InferCreationAttributes<Admin>> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare name: string;
  declare passwordHash: string;
  declare role: 'owner' | 'editor';
  declare active: CreationOptional<boolean>;
  declare lastLoginAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Admin.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    role: { type: DataTypes.ENUM('owner', 'editor'), allowNull: false, defaultValue: 'editor' },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'admins', underscored: true },
);

// One row per lesson, word, quiz, course, blog post… `data` holds the item exactly as the
// website's TypeScript types describe it (src/types in the frontend).
export class ContentItem extends Model<InferAttributes<ContentItem>, InferCreationAttributes<ContentItem>> {
  declare id: CreationOptional<number>;
  declare collection: string;
  declare key: string;
  declare data: Record<string, unknown>;
  declare published: CreationOptional<boolean>;
  declare position: CreationOptional<number>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

ContentItem.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    collection: { type: DataTypes.STRING(40), allowNull: false },
    key: { type: DataTypes.STRING(160), allowNull: false },
    data: { type: DataTypes.JSONB, allowNull: false },
    published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  {
    sequelize,
    tableName: 'content_items',
    underscored: true,
    indexes: [{ unique: true, fields: ['collection', 'key'] }],
  },
);

export class Setting extends Model<InferAttributes<Setting>, InferCreationAttributes<Setting>> {
  declare key: string;
  declare value: Record<string, unknown>;
}

Setting.init(
  {
    key: { type: DataTypes.STRING(60), primaryKey: true },
    value: { type: DataTypes.JSONB, allowNull: false },
  },
  { sequelize, tableName: 'settings', underscored: true },
);

// Learners: the students who sign up on the public site (separate from admins).
export class Learner extends Model<InferAttributes<Learner>, InferCreationAttributes<Learner>> {
  declare id: CreationOptional<string>;
  declare email: string;
  declare name: string;
  declare phone: CreationOptional<string | null>;
  declare passwordHash: string;
  declare active: CreationOptional<boolean>;
  // Raised on "log out everywhere" and password changes; tokens carrying an older value stop working.
  declare tokenVersion: CreationOptional<number>;
  declare lastLoginAt: CreationOptional<Date | null>;
  /** Extra personal details the learner fills in on their profile (city, goal, WhatsApp…). */
  declare profile: CreationOptional<LearnerProfile>;
  /** When the photo last changed; null when there is no photo. The photo is in learner_avatars. */
  declare avatarUpdatedAt: CreationOptional<Date | null>;
  // Access to every course and the AI tutor: the free trial after sign-up, and whatever the
  // admin grants (N months, an end date, or unlimited). Paid courses stay unlocked either way.
  declare trialEndsAt: CreationOptional<Date | null>;
  declare accessUntil: CreationOptional<Date | null>;
  declare accessUnlimited: CreationOptional<boolean>;
  /** A special price for this learner, set in the admin panel. */
  declare offer: CreationOptional<LearnerOffer | null>;
  declare blockedReason: CreationOptional<string | null>;
  declare adminNote: CreationOptional<string | null>;
  /** When the learner ticked "I agree to the Terms and Privacy Policy" at sign-up (DPDP Act consent record). */
  declare termsAcceptedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

export interface LearnerProfile {
  whatsapp?: string;
  dateOfBirth?: string;
  gender?: string;
  city?: string;
  state?: string;
  country?: string;
  occupation?: string;
  englishLevel?: string;
  goal?: string;
  about?: string;
}

export interface LearnerOffer {
  /** "price": the course costs `value` rupees; "percent": `value`% off. */
  kind: 'price' | 'percent';
  value: number;
  /** Only this course; null means every paid course. */
  courseId: string | null;
  note: string;
  expiresAt: string | null;
}

Learner.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    email: { type: DataTypes.STRING(254), allowNull: false, unique: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    phone: { type: DataTypes.STRING(15), allowNull: true },
    passwordHash: { type: DataTypes.STRING(100), allowNull: false },
    active: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: true },
    tokenVersion: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    lastLoginAt: { type: DataTypes.DATE, allowNull: true },
    profile: { type: DataTypes.JSONB, allowNull: false, defaultValue: {} },
    avatarUpdatedAt: { type: DataTypes.DATE, allowNull: true },
    trialEndsAt: { type: DataTypes.DATE, allowNull: true },
    accessUntil: { type: DataTypes.DATE, allowNull: true },
    accessUnlimited: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    offer: { type: DataTypes.JSONB, allowNull: true },
    blockedReason: { type: DataTypes.STRING(300), allowNull: true },
    adminNote: { type: DataTypes.TEXT, allowNull: true },
    termsAcceptedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'learners', underscored: true },
);

// Profile photos, kept out of the learners table so loading a learner stays light.
export class LearnerAvatar extends Model<InferAttributes<LearnerAvatar>, InferCreationAttributes<LearnerAvatar>> {
  declare learnerId: string;
  declare mime: string;
  declare data: Buffer;
}

LearnerAvatar.init(
  {
    learnerId: { type: DataTypes.UUID, primaryKey: true },
    mime: { type: DataTypes.STRING(30), allowNull: false },
    data: { type: DataTypes.BLOB, allowNull: false },
  },
  { sequelize, tableName: 'learner_avatars', underscored: true },
);

export type OrderStatus = 'pending' | 'paid' | 'failed' | 'refunded';

export class Order extends Model<InferAttributes<Order>, InferCreationAttributes<Order>> {
  declare orderId: string;
  declare userId: CreationOptional<string | null>;
  declare courseId: string;
  declare courseTitle: string;
  /** Set on subscription orders: the plan bought and how many months of access it adds. */
  declare planId: CreationOptional<string | null>;
  declare planMonths: CreationOptional<number | null>;
  declare amountPaise: number;
  declare customerName: string;
  declare customerEmail: string;
  declare customerPhone: string;
  declare status: CreationOptional<OrderStatus>;
  declare gatewayPaymentId: CreationOptional<string | null>;
  declare bankReference: CreationOptional<string | null>;
  declare refundId: CreationOptional<string | null>;
  declare paidAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Order.init(
  {
    orderId: { type: DataTypes.STRING(45), primaryKey: true },
    // The learner account that bought the course. Paid orders with this id unlock the course.
    userId: { type: DataTypes.UUID, allowNull: true },
    courseId: { type: DataTypes.STRING(160), allowNull: false },
    courseTitle: { type: DataTypes.STRING(200), allowNull: false },
    // Subscription orders keep "plan:<id>" in course_id, so they never unlock a single course.
    planId: { type: DataTypes.STRING(60), allowNull: true },
    planMonths: { type: DataTypes.INTEGER, allowNull: true },
    amountPaise: { type: DataTypes.INTEGER, allowNull: false },
    customerName: { type: DataTypes.STRING(120), allowNull: false },
    customerEmail: { type: DataTypes.STRING(254), allowNull: false },
    customerPhone: { type: DataTypes.STRING(15), allowNull: false },
    status: { type: DataTypes.ENUM('pending', 'paid', 'failed', 'refunded'), allowNull: false, defaultValue: 'pending' },
    gatewayPaymentId: { type: DataTypes.STRING(60), allowNull: true },
    bankReference: { type: DataTypes.STRING(80), allowNull: true },
    refundId: { type: DataTypes.STRING(60), allowNull: true },
    paidAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'orders', underscored: true, indexes: [{ fields: ['status'] }, { fields: ['customer_email'] }, { fields: ['user_id'] }] },
);

export class Message extends Model<InferAttributes<Message>, InferCreationAttributes<Message>> {
  declare id: CreationOptional<string>;
  declare name: string;
  declare email: string;
  declare phone: string | null;
  declare subject: string;
  declare message: string;
  declare status: CreationOptional<'new' | 'read' | 'archived'>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Message.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    name: { type: DataTypes.STRING(120), allowNull: false },
    email: { type: DataTypes.STRING(254), allowNull: false },
    phone: { type: DataTypes.STRING(20), allowNull: true },
    subject: { type: DataTypes.STRING(160), allowNull: false },
    message: { type: DataTypes.TEXT, allowNull: false },
    status: { type: DataTypes.ENUM('new', 'read', 'archived'), allowNull: false, defaultValue: 'new' },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'messages', underscored: true },
);

export class AuditLog extends Model<InferAttributes<AuditLog>, InferCreationAttributes<AuditLog>> {
  declare id: CreationOptional<number>;
  declare adminEmail: string;
  declare action: string;
  declare target: string | null;
  declare createdAt: CreationOptional<Date>;
}

AuditLog.init(
  {
    id: { type: DataTypes.INTEGER, autoIncrement: true, primaryKey: true },
    adminEmail: { type: DataTypes.STRING(254), allowNull: false },
    action: { type: DataTypes.STRING(120), allowNull: false },
    target: { type: DataTypes.STRING(240), allowNull: true },
    createdAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'audit_logs', underscored: true, updatedAt: false },
);

// What each learner used per day (India time): AI tutor messages and seconds on live calls.
// Daily rows give the paid per-day limits; their sum gives the free trial's one-off allowance.
export class LearnerUsage extends Model<InferAttributes<LearnerUsage>, InferCreationAttributes<LearnerUsage>> {
  declare learnerId: string;
  declare day: string;
  declare aiMessages: CreationOptional<number>;
  declare callSeconds: CreationOptional<number>;
}

LearnerUsage.init(
  {
    learnerId: { type: DataTypes.UUID, primaryKey: true },
    day: { type: DataTypes.DATEONLY, primaryKey: true },
    aiMessages: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    callSeconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
  },
  { sequelize, tableName: 'learner_usage', underscored: true, timestamps: false },
);

export type CallDirection = 'outgoing' | 'incoming' | 'room';
export type CallOutcome = 'completed' | 'no-answer' | 'declined' | 'missed' | 'cancelled' | 'limit' | 'dropped';

// One row per learner per call: who they talked with, when, and for how long.
export class CallLog extends Model<InferAttributes<CallLog>, InferCreationAttributes<CallLog>> {
  declare id: CreationOptional<string>;
  declare learnerId: string;
  declare roomId: string;
  declare roomName: string;
  declare kind: 'direct' | 'team';
  declare direction: CallDirection;
  declare withNames: string;
  declare startedAt: Date;
  declare endedAt: Date;
  declare talkSeconds: number;
  declare outcome: CallOutcome;
}

CallLog.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    learnerId: { type: DataTypes.UUID, allowNull: false },
    roomId: { type: DataTypes.STRING(40), allowNull: false },
    roomName: { type: DataTypes.STRING(160), allowNull: false },
    kind: { type: DataTypes.STRING(10), allowNull: false },
    direction: { type: DataTypes.STRING(10), allowNull: false },
    withNames: { type: DataTypes.STRING(500), allowNull: false, defaultValue: '' },
    startedAt: { type: DataTypes.DATE, allowNull: false },
    endedAt: { type: DataTypes.DATE, allowNull: false },
    talkSeconds: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    outcome: { type: DataTypes.STRING(12), allowNull: false },
  },
  { sequelize, tableName: 'call_logs', underscored: true, timestamps: false, indexes: [{ fields: ['learner_id', 'started_at'] }] },
);

// E-books: PDFs the admin uploads. The PDF and cover image are files in config.ebooksDir
// (a Docker volume); only learners with a paid course can open them (services/ebooks.ts).
export class Ebook extends Model<InferAttributes<Ebook>, InferCreationAttributes<Ebook>> {
  declare id: CreationOptional<string>;
  declare title: string;
  declare author: CreationOptional<string>;
  declare description: CreationOptional<string>;
  /** Only learners who bought this course (or have full access) can open it; null = any paid learner. */
  declare courseId: CreationOptional<string | null>;
  /** Price in rupees when the e-book is sold on its own; 0 = not sold separately (comes with paid courses). */
  declare price: CreationOptional<number>;
  declare published: CreationOptional<boolean>;
  declare position: CreationOptional<number>;
  /** The uploaded PDF's original name and size; null until a PDF is uploaded. */
  declare fileName: CreationOptional<string | null>;
  declare fileSize: CreationOptional<number | null>;
  declare fileUpdatedAt: CreationOptional<Date | null>;
  declare coverMime: CreationOptional<string | null>;
  declare coverUpdatedAt: CreationOptional<Date | null>;
  declare createdAt: CreationOptional<Date>;
  declare updatedAt: CreationOptional<Date>;
}

Ebook.init(
  {
    id: { type: DataTypes.UUID, defaultValue: DataTypes.UUIDV4, primaryKey: true },
    title: { type: DataTypes.STRING(200), allowNull: false },
    author: { type: DataTypes.STRING(120), allowNull: false, defaultValue: '' },
    description: { type: DataTypes.TEXT, allowNull: false, defaultValue: '' },
    courseId: { type: DataTypes.STRING(160), allowNull: true },
    price: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    published: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
    position: { type: DataTypes.INTEGER, allowNull: false, defaultValue: 0 },
    fileName: { type: DataTypes.STRING(200), allowNull: true },
    fileSize: { type: DataTypes.INTEGER, allowNull: true },
    fileUpdatedAt: { type: DataTypes.DATE, allowNull: true },
    coverMime: { type: DataTypes.STRING(30), allowNull: true },
    coverUpdatedAt: { type: DataTypes.DATE, allowNull: true },
    createdAt: DataTypes.DATE,
    updatedAt: DataTypes.DATE,
  },
  { sequelize, tableName: 'ebooks', underscored: true },
);

/** Creates any missing tables. Safe to run on every start; it never drops data. */
export async function initDatabase(): Promise<void> {
  await sequelize.authenticate();
  // sync() creates missing tables but never changes existing ones, so columns added after
  // the first release are added here (idempotent, keeps the data).
  const orders = await sequelize.getQueryInterface().describeTable('orders').catch(() => null);
  if (orders && !orders.user_id) {
    await sequelize.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS user_id UUID');
  }
  if (orders && !orders.plan_id) {
    await sequelize.query('ALTER TABLE orders ADD COLUMN IF NOT EXISTS plan_id VARCHAR(60), ADD COLUMN IF NOT EXISTS plan_months INTEGER');
  }
  const learners = await sequelize.getQueryInterface().describeTable('learners').catch(() => null);
  if (learners && !learners.trial_ends_at) {
    await sequelize.query(`
      ALTER TABLE learners
        ADD COLUMN IF NOT EXISTS profile JSONB NOT NULL DEFAULT '{}'::jsonb,
        ADD COLUMN IF NOT EXISTS avatar_updated_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS trial_ends_at TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS access_until TIMESTAMPTZ,
        ADD COLUMN IF NOT EXISTS access_unlimited BOOLEAN NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS offer JSONB,
        ADD COLUMN IF NOT EXISTS blocked_reason VARCHAR(300),
        ADD COLUMN IF NOT EXISTS admin_note TEXT`);
    // Accounts made before the free trial existed get one too, starting now.
    await sequelize.query("UPDATE learners SET trial_ends_at = now() + interval '24 hours' WHERE trial_ends_at IS NULL");
  }
  if (learners && !learners.terms_accepted_at) {
    await sequelize.query('ALTER TABLE learners ADD COLUMN IF NOT EXISTS terms_accepted_at TIMESTAMPTZ');
  }
  const ebooks = await sequelize.getQueryInterface().describeTable('ebooks').catch(() => null);
  if (ebooks && !ebooks.price) {
    await sequelize.query('ALTER TABLE ebooks ADD COLUMN IF NOT EXISTS price INTEGER NOT NULL DEFAULT 0');
  }
  await sequelize.sync();
}
