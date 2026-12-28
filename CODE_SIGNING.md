# Code signing policy

The Chess Context Lab ALIVE application for free code signing was submitted to SignPath Foundation on December 20, 2026 and was not approved. No Foundation production certificate has been issued. The MIND 5.1 installer is unsigned. Any future production signing requires an approved certificate and a reviewed release workflow; historical development signatures do not apply to new installers.

## Roles

- Maintainer and committer: [SrCavaloOFC](https://github.com/SrCavaloOFC), repository owner.
- Reviewer of external contributions: the repository maintainer.
- Approver of production signing requests: the repository maintainer, after review of the build and release metadata.

## Planned signing process

- Release installers are built on a GitHub-hosted Windows runner from the source committed to this repository.
- The artifact configuration limits signing to the approved Chess Context Lab ALIVE installer and its product metadata.
- A project maintainer manually approves each production signing request.
- Maintainers use multi-factor authentication on GitHub and SignPath.
- The production certificate and its private key are managed by SignPath Foundation.
- The project's verified production signature, timestamp and resulting SHA-256 are published with each signed release.

Attribution planned upon approval: Free code signing provided by SignPath.io, certificate by SignPath Foundation.

The [privacy policy](PRIVACY.md) describes how the application interacts with player data and external services.
