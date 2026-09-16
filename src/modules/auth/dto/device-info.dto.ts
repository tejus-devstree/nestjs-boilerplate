import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { DeviceType } from '../../../common/constants/enum';

// Optional client metadata sent with a login. Gives the session row a name in
// a future "your devices" screen, and a push target for proximity alerts.
export class DeviceInfoDto {
    @ApiPropertyOptional({ example: 'a3f1c8e0-…', description: 'Stable per-install id. Re-logging in from the same device reuses its session row.' })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    deviceId?: string;

    @ApiPropertyOptional({ example: "Jane's iPhone" })
    @IsOptional()
    @IsString()
    @MaxLength(255)
    deviceName?: string;

    @ApiPropertyOptional({ enum: DeviceType, example: DeviceType.IOS })
    @IsOptional()
    @IsEnum(DeviceType)
    deviceType?: DeviceType;

    @ApiPropertyOptional({ example: '1.0.0' })
    @IsOptional()
    @IsString()
    @MaxLength(50)
    appVersion?: string;

    @ApiPropertyOptional({ description: 'FCM/APNs token for push notifications.' })
    @IsOptional()
    @IsString()
    @MaxLength(500)
    pushToken?: string;
}
