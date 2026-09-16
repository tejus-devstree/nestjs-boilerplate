import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsOptional, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import {
    normalizeUsername,
    USERNAME_MAX_LENGTH,
    USERNAME_MIN_LENGTH,
    USERNAME_PATTERN,
    USERNAME_RULE_MESSAGE,
} from '../../../common/constants/username.constant';

const trimmed = ({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim() : value);

/**
 * Every field is optional — send only what changed. A field left out is left
 * alone; sending `null` clears it.
 */
export class UpdateProfileDto {
    @ApiPropertyOptional({ example: 'Krishna Vandra', maxLength: 150 })
    @IsOptional()
    @IsString()
    @MinLength(1)
    @MaxLength(150)
    @Transform(trimmed)
    name?: string;

    @ApiPropertyOptional({
        example: 'krishna.v',
        minLength: USERNAME_MIN_LENGTH,
        maxLength: USERNAME_MAX_LENGTH,
        description: 'Unique handle. Same rules as on POST /auth/register; 409 if another account has it.',
    })
    @IsOptional()
    @IsString()
    @Transform(normalizeUsername)
    @Matches(USERNAME_PATTERN, { message: USERNAME_RULE_MESSAGE })
    username?: string;

    @ApiPropertyOptional({
        example: 'jane@example.com',
        description:
            'Changing this marks the account unverified and emails a code to the NEW address. The user must verify it before they can log in again — see the note on this endpoint.',
    })
    @IsOptional()
    @IsEmail()
    @MaxLength(255)
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
    email?: string;

    @ApiPropertyOptional({ example: '7567350511' })
    @IsOptional()
    @IsString()
    @MaxLength(20)
    @Matches(/^\+?[\d\s\-()]{6,20}$/, { message: 'phone must be a valid phone number' })
    @Transform(trimmed)
    phone?: string;

    @ApiPropertyOptional({ example: 'Chasing good coffee and better views.', maxLength: 500 })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    @Transform(trimmed)
    bio?: string;
}
