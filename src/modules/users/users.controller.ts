import { Body, Controller, Delete, Get, HttpStatus, Patch } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MESSAGE_CODE } from '../../common/constants/message-code.enum';
import { ApiResponseDto } from '../../common/decorators/api-response-dto.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUser } from '../../common/decorators/current-user.decorator';
import { MessageResponseDto } from '../../common/dtos/response/message.response.dto';
import { UserProfileResponseDto } from '../../common/dtos/response/user-profile.response.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';
import { UsersService } from './users.service';

@ApiTags('users')
@Controller('users')
export class UsersController {
    constructor(private readonly usersService: UsersService) {}

    @Get('me')
    @ApiOperation({ summary: 'The signed-in user’s profile.' })
    @ApiResponseDto(UserProfileResponseDto, HttpStatus.OK, MESSAGE_CODE.PROFILE_FETCHED)
    async me(@CurrentUser() user: JwtUser) {
        return { data: await this.usersService.findViewOrFail(user.userId) };
    }

    @Patch('me')
    @ApiOperation({
        summary: 'Update the signed-in user’s profile.',
        description: [
            'Every field is optional — send only what changed.',
            '',
            '**Changing `email` is not a plain edit.** It takes the account back to unverified and emails a',
            'code to the new address; the user must complete `POST /auth/verify-otp` before they can log in',
            'again. Their current token keeps working until it expires. A typo here locks the account out, so',
            'confirm the new address in the UI first.',
        ].join('\n'),
    })
    @ApiResponseDto(UserProfileResponseDto, HttpStatus.OK, MESSAGE_CODE.PROFILE_UPDATED, undefined, [
        HttpStatus.BAD_REQUEST,
        HttpStatus.FORBIDDEN,
        HttpStatus.CONFLICT,
    ])
    async updateMe(@CurrentUser() user: JwtUser, @Body() dto: UpdateProfileDto) {
        return { data: await this.usersService.updateProfile(user.userId, dto) };
    }

    @Delete('me')
    @ApiOperation({ summary: 'Soft-delete the signed-in user’s account.' })
    @ApiResponseDto(MessageResponseDto, HttpStatus.OK, MESSAGE_CODE.ACCOUNT_DELETED)
    async deleteMe(@CurrentUser() user: JwtUser) {
        await this.usersService.softDelete(user.userId);
        return { data: { ok: true } };
    }
}
