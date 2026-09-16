import { ApiProperty } from '@nestjs/swagger';
import { Expose } from 'class-transformer';
import { Role, UserStatus } from '../../constants/enum';
import { Permission } from '../../constants/permission.enum';

// The public shape of a user. Only @Expose()d fields survive the response
// interceptor, so password_hash can never ride along by accident.
export class UserProfileResponseDto {
    @ApiProperty({ format: 'uuid' })
    @Expose()
    id: string;

    @ApiProperty({ example: 'jane@example.com' })
    @Expose()
    email: string;

    @ApiProperty({ example: 'krishna.v', description: 'Unique, lowercase.' })
    @Expose()
    username: string;

    @ApiProperty({ example: 'Krishna Vandra', nullable: true })
    @Expose()
    name: string | null;

    @ApiProperty({ example: '7567350511', nullable: true })
    @Expose()
    phone: string | null;

    @ApiProperty({ example: 'Chasing good coffee and better views.', nullable: true })
    @Expose()
    bio: string | null;

    @ApiProperty({ example: true })
    @Expose()
    emailVerified: boolean;

    @ApiProperty({ enum: UserStatus, example: UserStatus.ACTIVE })
    @Expose()
    status: UserStatus;

    @ApiProperty({ enum: Role, example: Role.USER })
    @Expose()
    role: Role;

    @ApiProperty({
        enum: Permission,
        isArray: true,
        example: [],
        description:
            'What this account may do beyond its own data; empty for a normal user. Use it to show or hide admin UI — the server enforces it regardless.',
    })
    @Expose()
    permissions: Permission[];

    @ApiProperty()
    @Expose()
    createdAt: Date;
}
