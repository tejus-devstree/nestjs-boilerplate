import { Body, Controller, Get, HttpStatus, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RevokeReason, UserStatus } from '../../common/constants/enum';
import { MESSAGE_CODE } from '../../common/constants/message-code.enum';
import { Permission } from '../../common/constants/permission.enum';
import { ResponseType } from '../../common/constants/response-type.enum';
import { ApiResponseDto } from '../../common/decorators/api-response-dto.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import type { JwtUser } from '../../common/decorators/current-user.decorator';
import { RequirePermissions } from '../../common/decorators/require-permissions.decorator';
import { TokenService } from '../auth/services/token.service';
import { AdminListUsersQueryDto } from '../users/dto/admin-list-users.query.dto';
import { AdminUserResponseDto } from '../users/dto/admin-user.response.dto';
import { UpdateUserRoleDto } from '../users/dto/update-user-role.dto';
import { UpdateUserStatusDto } from '../users/dto/update-user-status.dto';
import { UsersService } from '../users/users.service';

// Reading needs USERS_READ (class); changing needs USERS_MANAGE as well (handler).
@ApiTags('admin')
@RequirePermissions(Permission.USERS_READ)
@Controller('admin/users')
export class AdminUsersController {
    constructor(
        private readonly usersService: UsersService,
        private readonly tokenService: TokenService,
    ) {}

    @Get()
    @ApiOperation({ summary: 'List accounts.', description: 'Filter by `q` (email or name), `role` and `status`. Deleted accounts are not listed.' })
    @ApiResponseDto(AdminUserResponseDto, HttpStatus.OK, MESSAGE_CODE.USERS_FETCHED, ResponseType.PAGINATED, [HttpStatus.FORBIDDEN])
    async list(@Query() query: AdminListUsersQueryDto) {
        return this.usersService.listForAdmin(query);
    }

    @Get(':id')
    @ApiOperation({ summary: 'One account.' })
    @ApiResponseDto(AdminUserResponseDto, HttpStatus.OK, MESSAGE_CODE.USER_FETCHED, undefined, [HttpStatus.FORBIDDEN, HttpStatus.NOT_FOUND])
    async findOne(@Param('id', ParseUUIDPipe) id: string) {
        return { data: await this.usersService.findViewOrFail(id) };
    }

    @Patch(':id/role')
    @RequirePermissions(Permission.USERS_MANAGE)
    @ApiOperation({
        summary: "Change an account's role.",
        description: [
            "Takes effect on the account's next request; it does not need a new token.",
            'You cannot change your own role (400), and the last active admin cannot be demoted (409).',
        ].join('\n'),
    })
    @ApiResponseDto(AdminUserResponseDto, HttpStatus.OK, MESSAGE_CODE.USER_ROLE_UPDATED, undefined, [
        HttpStatus.BAD_REQUEST,
        HttpStatus.FORBIDDEN,
        HttpStatus.NOT_FOUND,
        HttpStatus.CONFLICT,
    ])
    async updateRole(@CurrentUser() actor: JwtUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserRoleDto) {
        return { data: await this.usersService.setRole(actor.userId, id, dto.role) };
    }

    @Patch(':id/status')
    @RequirePermissions(Permission.USERS_MANAGE)
    @ApiOperation({
        summary: 'Suspend, deactivate or reactivate an account.',
        description: [
            'Anything but `active` ends every session at once: the refresh token stops working and the access token',
            'is refused on its next use. Login answers 423 `ACCOUNT_SUSPENDED` until the account is reactivated.',
            'You cannot change your own status (400), and the last active admin cannot be suspended (409).',
        ].join('\n'),
    })
    @ApiResponseDto(AdminUserResponseDto, HttpStatus.OK, MESSAGE_CODE.USER_STATUS_UPDATED, undefined, [
        HttpStatus.BAD_REQUEST,
        HttpStatus.FORBIDDEN,
        HttpStatus.NOT_FOUND,
        HttpStatus.CONFLICT,
    ])
    async updateStatus(@CurrentUser() actor: JwtUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateUserStatusDto) {
        const user = await this.usersService.setStatus(actor.userId, id, dto.status);
        // Here rather than in UsersService: AuthModule imports UsersModule, so
        // UsersService cannot reach TokenService without a cycle.
        if (dto.status !== UserStatus.ACTIVE) await this.tokenService.revoke(id, undefined, RevokeReason.ADMIN);
        return { data: user };
    }
}
