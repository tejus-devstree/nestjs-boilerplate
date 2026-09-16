import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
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
 * The signup form, minus `confirmPassword` — a form-level check. The server
 * already holds the password it is about to hash; comparing it to a second copy
 * of itself proves nothing. Keep the field in the UI, not on the wire.
 */
export class RegisterDto {
    @ApiProperty({ example: 'Krishna Vandra', maxLength: 150 })
    @IsString()
    @MinLength(1)
    @MaxLength(150)
    @Transform(trimmed)
    name: string;

    @ApiProperty({
        example: 'krishna.v',
        minLength: USERNAME_MIN_LENGTH,
        maxLength: USERNAME_MAX_LENGTH,
        description:
            'Unique handle other people invite you by. Lowercased; a–z, 0–9, `_` and `.`, no leading, trailing or double dot. A leading `@` is dropped.',
    })
    @IsString()
    @Transform(normalizeUsername)
    @Matches(USERNAME_PATTERN, { message: USERNAME_RULE_MESSAGE })
    username: string;

    @ApiPropertyOptional({
        example: '7567350511',
        description: 'Optional. Stored as given, aside from trimming — digits, spaces, dashes, brackets and a leading + are accepted.',
    })
    @IsOptional()
    @IsString()
    @MaxLength(20)
    // Deliberately loose: numbers arrive in many shapes and nothing here
    // depends on the format yet. Tighten it when phone verification exists and
    // the value has to be dialable.
    @Matches(/^\+?[\d\s\-()]{6,20}$/, { message: 'phone must be a valid phone number' })
    @Transform(trimmed)
    phone?: string;

    @ApiProperty({ example: 'jane@example.com' })
    @IsEmail()
    @MaxLength(255)
    @Transform(({ value }: { value: unknown }) => (typeof value === 'string' ? value.trim().toLowerCase() : value))
    email: string;

    @ApiProperty({ example: 'correct-horse-battery', minLength: 8, maxLength: 72 })
    @IsString()
    // 72 bytes is bcrypt's hard input limit — anything beyond it is silently
    // ignored by the algorithm, so reject it rather than pretend it counted.
    @MinLength(8)
    @MaxLength(72)
    password: string;
}
