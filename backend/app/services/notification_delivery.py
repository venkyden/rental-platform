"""
SMS and WhatsApp delivery via Twilio. Emails go through app.services.email.

Usage:
    delivery = NotificationDelivery()
    await delivery.send_whatsapp(to="+33612345678", message="...")
"""

import logging
import os

import httpx

logger = logging.getLogger(__name__)


class NotificationDelivery:
    """
    Handles actual delivery of notifications via different channels.

    Environment variables needed:
    - TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN for SMS/WhatsApp
    - TWILIO_PHONE_NUMBER for SMS
    - TWILIO_WHATSAPP_NUMBER for WhatsApp (e.g., "whatsapp:+14155238886")
    """

    def __init__(self):
        # Twilio config (SMS + WhatsApp)
        self.twilio_sid = os.getenv("TWILIO_ACCOUNT_SID")
        self.twilio_token = os.getenv("TWILIO_AUTH_TOKEN")
        self.twilio_phone = os.getenv("TWILIO_PHONE_NUMBER")
        self.twilio_whatsapp = os.getenv(
            "TWILIO_WHATSAPP_NUMBER", "whatsapp:+14155238886"
        )

    async def send_sms(self, to: str, message: str) -> bool:
        """
        Send SMS via Twilio.
        Phone number should be in E.164 format: +33612345678
        """
        if not self.twilio_sid or not self.twilio_token:
            logger.warning(
                f"Twilio not configured. Would SMS to {to}: {message[:50]}..."
            )
            return False

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"https://api.twilio.com/2010-04-01/Accounts/{self.twilio_sid}/Messages.json",
                    auth=(self.twilio_sid, self.twilio_token),
                    data={"From": self.twilio_phone, "To": to, "Body": message},
                )
                if response.status_code == 201:
                    logger.info(f"SMS sent to {to}")
                    return True
                else:
                    logger.error(f"Twilio SMS error: {response.text}")
                    return False
        except Exception as e:
            logger.error(f"SMS send failed: {e}")
            return False

    async def send_whatsapp(self, to: str, message: str) -> bool:
        """
        Send WhatsApp message via Twilio.
        Phone number should be in E.164 format: +33612345678

        Note: Twilio WhatsApp requires pre-approved templates for business-initiated messages.
        For user-initiated conversations (within 24h window), free-form messages work.
        """
        if not self.twilio_sid or not self.twilio_token:
            logger.warning(
                f"Twilio not configured. Would WhatsApp to {to}: {message[:50]}..."
            )
            return False

        # Format for WhatsApp
        to_whatsapp = f"whatsapp:{to}" if not to.startswith("whatsapp:") else to

        try:
            async with httpx.AsyncClient() as client:
                response = await client.post(
                    f"https://api.twilio.com/2010-04-01/Accounts/{self.twilio_sid}/Messages.json",
                    auth=(self.twilio_sid, self.twilio_token),
                    data={
                        "From": self.twilio_whatsapp,
                        "To": to_whatsapp,
                        "Body": message,
                    },
                )
                if response.status_code == 201:
                    logger.info(f"WhatsApp sent to {to}")
                    return True
                else:
                    logger.error(f"Twilio WhatsApp error: {response.text}")
                    return False
        except Exception as e:
            logger.error(f"WhatsApp send failed: {e}")
            return False

