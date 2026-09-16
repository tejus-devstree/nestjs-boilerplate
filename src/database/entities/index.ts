// One list of entities, imported by both the runtime DatabaseModule and the CLI
// data-source — so a new entity is registered in exactly one place.
import { Department } from './department.entity';
import { OtpVerification } from './otp-verification.entity';
import { Session } from './session.entity';
import { User } from './user.entity';

export const ENTITIES = [User, Session, OtpVerification, Department];

export { Department, OtpVerification, Session, User };
