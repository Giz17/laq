"""Validation service for checking annexure and LAQ references."""

import json
import re
from typing import Dict, List, Optional, Tuple

from app.services.config import Config
from app.services.database import DatabaseError, LAQDatabase


class ValidationError(Exception):
    """Raised when validation fails."""

    pass


class ValidationService:
    """Service for validating annexure and LAQ references."""

    def __init__(self, config: Config):
        """Initialize the validation service.

        Args:
            config: Application configuration
        """
        self.config = config
        self.db = LAQDatabase(config)

    def validate_laq_annexure_references(self, laq_number: str, pdf_name: str) -> Dict:
        """Validate that annexures referenced in LAQ answers exist in the database.

        Args:
            laq_number: LAQ number to validate
            pdf_name: PDF name to validate

        Returns:
            Validation report dictionary
        """
        try:
            # Get LAQ documents for this number and PDF
            laq_results = self.db.collection.get(
                where={
                    "$and": [
                        {"laq_number": str(laq_number)},
                        {"pdf": pdf_name},
                    ]
                },
                include=["metadatas", "documents"],
            )

            # Note: Annexures are now handled by external service, not stored locally.
            # All referenced_annexures metadata is extracted from LAQ answers.
            referenced_annexures = set()
            for metadata in laq_results.get("metadatas", []):
                refs = metadata.get("referenced_annexures", "[]")
                try:
                    refs_list = json.loads(refs)
                    for ref in refs_list:
                        referenced_annexures.add(self._normalize_annexure_label(ref))
                except (json.JSONDecodeError, TypeError):
                    pass

            # Locally stored annexures are empty (handled by external service)
            available_annexures = set()

            # All referenced annexures are considered missing (external service handles them)
            missing_annexures = referenced_annexures

            return {
                "laq_number": laq_number,
                "pdf_name": pdf_name,
                "total_laq_documents": len(laq_results.get("metadatas", [])),
                "total_annexures": 0,  # Handled externally
                "referenced_annexures": sorted(list(referenced_annexures)),
                "available_annexures": sorted(list(available_annexures)),
                "missing_annexures": sorted(list(missing_annexures)),
                "unreferenced_annexures": [],
                "validation_status": (
                    "valid"
                    if not missing_annexures
                    else "valid_with_external_annexures"
                ),
                "issues": [
                    (
                        f"Annexures referenced (handled by external service): {', '.join(sorted(missing_annexures))}"
                        if missing_annexures
                        else None
                    ),
                ],
                "issues": [
                    issue
                    for issue in [
                        (
                            f"Annexures referenced (handled by external service): {', '.join(sorted(missing_annexures))}"
                            if missing_annexures
                            else None
                        ),
                    ]
                    if issue is not None
                ],
            }

        except DatabaseError as e:
            raise ValidationError(f"Database error during validation: {e}")
        except Exception as e:
            raise ValidationError(f"Unexpected error during validation: {e}")

    def _normalize_annexure_label(self, label: str) -> str:
        """
        Normalize annexure labels to Roman numeral only.
        Examples:
        - "Annexure-I" → "I"
        - "annexure ii" → "II"
        - "III" → "III"
        """
        if not label:
            return ""

        label = label.upper().strip()
        label = re.sub(r"ANNEXURE[-\s]*", "", label)
        return label

    def validate_all_laqs(self) -> Dict:
        """Validate annexure references for all LAQs in the database.

        Returns:
            Summary validation report
        """
        try:
            # Get all LAQ documents
            all_results = self.db.collection.get(
                include=["metadatas"]
            )

            # Group by LAQ number and PDF
            laq_groups = {}
            for metadata in all_results.get("metadatas", []):
                laq_num = metadata.get("laq_num")
                pdf = metadata.get("pdf")
                if laq_num and pdf:
                    key = f"{laq_num}_{pdf}"
                    if key not in laq_groups:
                        laq_groups[key] = {"laq_number": laq_num, "pdf_name": pdf}

            # Validate each group
            validation_reports = []
            total_issues = 0

            for group in laq_groups.values():
                report = self.validate_laq_annexure_references(
                    group["laq_number"], group["pdf_name"]
                )
                validation_reports.append(report)
                if report["validation_status"] == "invalid":
                    total_issues += 1

            return {
                "total_laqs_validated": len(validation_reports),
                "total_with_issues": total_issues,
                "validation_reports": validation_reports,
                "summary": {
                    "valid_laqs": len(validation_reports) - total_issues,
                    "invalid_laqs": total_issues,
                    "overall_status": "valid" if total_issues == 0 else "invalid",
                },
            }

        except Exception as e:
            raise ValidationError(f"Error during bulk validation: {e}")

    def get_annexure_usage_stats(self) -> Dict:
        """Get statistics about annexure references in LAQs.
        
        Note: Annexures are now handled by external service.
        This returns statistics about references only.

        Returns:
            Usage statistics
        """
        try:
            # Get all LAQ documents
            laq_results = self.db.collection.get(
                include=["metadatas"]
            )

            # Count annexure references
            annexure_usage = {}
            total_references = 0

            for metadata in laq_results.get("metadatas", []):
                refs = metadata.get("referenced_annexures", "[]")
                try:
                    refs_list = json.loads(refs)
                    for ref in refs_list:
                        annexure_usage[ref] = annexure_usage.get(ref, 0) + 1
                        total_references += 1
                except (json.JSONDecodeError, TypeError):
                    pass

            # Note: Local annexures no longer stored. All annexures handled externally.
            return {
                "total_annexure_documents": 0,  # Handled externally
                "unique_annexure_labels": len(annexure_usage),
                "total_references_in_laqs": total_references,
                "unique_referenced_annexures": len(annexure_usage),
                "annexure_usage_breakdown": dict(sorted(annexure_usage.items())),
                "unreferenced_annexures": [],
                "referenced_but_missing": [],
                "note": "Annexures are managed by external service",
            }

        except DatabaseError as e:
            raise ValidationError(f"Database error getting usage stats: {e}")
        except Exception as e:
            raise ValidationError(f"Unexpected error getting usage stats: {e}")
