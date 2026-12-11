from django.urls import reverse

from apps.core.models import Lead, Organization
from tests.base import SafePostgresTestCase


class ContentClubLandingTests(SafePostgresTestCase):
    def setUp(self):
        Organization.objects.get_or_create(
            name="Urban Nexus Test LP",
            defaults={"status": "active", "contact_email": "lp@test.example.invalid"},
        )

    def test_landing_page_renders_at_root(self):
        url = reverse("storefront:home")
        response = self.client.get(url)
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Brand shoots, creatives and AI agents at a fixed price.")
        self.assertContains(response, "Spark")
        self.assertContains(response, "Startup Launch")

    def test_lp_alias_matches_home(self):
        self.assertEqual(
            self.client.get(reverse("storefront:lp_content_club")).status_code,
            200,
        )

    def test_classic_home_renders_old_storefront(self):
        response = self.client.get(reverse("storefront:classic_home"))
        self.assertEqual(response.status_code, 200)
        self.assertContains(response, "Run content production like a modern creative operations team")

    def test_enquiry_creates_lead(self):
        url = reverse("storefront:home")
        package_key = "brand_shoot|spark|Spark|₹12,999 excl. GST"
        response = self.client.post(
            url,
            {
                "name": "Test Buyer",
                "email": "buyer@test.example.invalid",
                "phone": "9999999999",
                "company": "Test Co",
                "package_key": package_key,
                "message": "Interested in Spark",
            },
        )
        self.assertEqual(response.status_code, 302)
        lead = Lead.objects.filter(email="buyer@test.example.invalid").order_by("-created_at").first()
        self.assertIsNotNone(lead)
        self.assertEqual(lead.source, "content_club_lp")
        self.assertIn("spark", lead.notes)