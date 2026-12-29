import { Body, Controller, Get, Patch, Post } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";
import {
  CurrentUser,
  Public,
  type AuthenticatedUser,
} from "../common/auth.decorators";
import { AuthService } from "./auth.service";
import {
  ForgotPasswordDto,
  LoginDto,
  RefreshTokenDto,
  RegisterDto,
  UpdateProfileDto,
} from "./auth.dto";

@ApiTags("Auth")
@Controller("auth")
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public()
  @Post("register")
  @ApiOperation({ summary: "Register a new customer account (always assigns CUSTOMER role)" })
  register(@Body() dto: RegisterDto) {
    return this.auth.register(dto);
  }

  @Public()
  @Post("login")
  @ApiOperation({ summary: "Sign in with email and password" })
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto);
  }

  @Public()
  @Post("refresh")
  @ApiOperation({ summary: "Refresh Supabase access token" })
  refresh(@Body() dto: RefreshTokenDto) {
    return this.auth.refresh(dto);
  }

  @Public()
  @Post("forgot-password")
  @ApiOperation({ summary: "Send password reset email" })
  forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.auth.forgotPassword(dto);
  }

  @ApiBearerAuth()
  @Post("logout")
  @ApiOperation({ summary: "Sign out current session" })
  logout(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.logout(user.accessToken);
  }

  @ApiBearerAuth()
  @Post("sync-profile")
  @ApiOperation({ summary: "Persist latest Supabase Auth / Google OAuth user details to profiles table" })
  syncProfile(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.syncProfileFromAuth(user);
  }

  @ApiBearerAuth()
  @Get("me")
  @ApiOperation({ summary: "Get authenticated user profile, role, and permissions" })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.auth.me(user);
  }

  @ApiBearerAuth()
  @Patch("profile")
  @ApiOperation({ summary: "Update current user profile (role/status cannot be modified)" })
  updateProfile(@CurrentUser() user: AuthenticatedUser, @Body() dto: UpdateProfileDto) {
    return this.auth.updateProfile(user, dto);
  }
}

