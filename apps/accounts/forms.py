from django import forms
from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError
from django.core.validators import validate_email


class LoginForm(forms.Form):
    email = forms.EmailField(
        widget=forms.EmailInput(
            attrs={
                "class": "input-field",
                "placeholder": "you@company.com",
                "autocomplete": "email",
            }
        ),
    )
    password = forms.CharField(
        widget=forms.PasswordInput(
            attrs={
                "class": "input-field pr-10",
                "id": "login-password",
                "autocomplete": "current-password",
            }
        ),
    )
    next = forms.CharField(required=False, widget=forms.HiddenInput())

    def clean_email(self):
        email = self.cleaned_data["email"].strip().lower()
        validate_email(email)
        return email


class OTPRequestForm(forms.Form):
    email = forms.EmailField(
        widget=forms.EmailInput(
            attrs={
                "class": "input-field",
                "placeholder": "you@company.com",
                "autocomplete": "email",
            }
        ),
    )
    next = forms.CharField(required=False, widget=forms.HiddenInput())

    def clean_email(self):
        email = self.cleaned_data["email"].strip().lower()
        validate_email(email)
        return email


class OTPVerifyForm(forms.Form):
    otp = forms.CharField(
        min_length=6,
        max_length=6,
        widget=forms.HiddenInput(attrs={"id": "otp-combined"}),
    )
    next = forms.CharField(required=False, widget=forms.HiddenInput())

    def clean_otp(self):
        otp = self.cleaned_data["otp"].strip()
        if len(otp) != 6 or not otp.isdigit():
            raise forms.ValidationError("Enter the 6-digit verification code.")
        return otp


class ForgotPasswordForm(forms.Form):
    email = forms.EmailField(
        widget=forms.EmailInput(
            attrs={"class": "input-field", "placeholder": "you@company.com", "autocomplete": "email"}
        ),
    )

    def clean_email(self):
        email = self.cleaned_data["email"].strip().lower()
        validate_email(email)
        return email


class ResetPasswordForm(forms.Form):
    password1 = forms.CharField(
        label="New password",
        widget=forms.PasswordInput(
            attrs={"class": "input-field pr-10", "autocomplete": "new-password", "id": "reset-password-1"}
        ),
    )
    password2 = forms.CharField(
        label="Confirm password",
        widget=forms.PasswordInput(
            attrs={"class": "input-field pr-10", "autocomplete": "new-password", "id": "reset-password-2"}
        ),
    )

    def clean(self):
        cleaned = super().clean()
        p1 = cleaned.get("password1")
        p2 = cleaned.get("password2")
        if p1 and p2 and p1 != p2:
            raise forms.ValidationError("Passwords do not match.")
        if p1:
            try:
                validate_password(p1)
            except ValidationError as exc:
                self.add_error("password1", exc)
        return cleaned