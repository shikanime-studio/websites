import {
  PageShell,
  StudioPageHeader,
  StudioPath,
} from "@shikanime-studio/design";
import {
  formattingTag,
  useLanguage,
  useStudioWords,
} from "@shikanime-studio/design/i18n";
import { createFileRoute } from "@tanstack/react-router";
import { useWords } from "../i18n/messages";

export const Route = createFileRoute("/privacy-notices")({
  component: PrivacyNoticesPage,
});

const UPDATED = new Date("2023-09-25");

function PrivacyNoticesPage() {
  const t = useWords();
  const words = useStudioWords();
  const language = useLanguage();
  const date = new Intl.DateTimeFormat(formattingTag[language], {
    dateStyle: "long",
    timeZone: "UTC",
  }).format(UPDATED);
  return (
    <>
      <StudioPath
        current={t("privacy.title")}
        levels={[{ href: "/", label: words.home }]}
      />
      <PageShell>
        <StudioPageHeader
          kicker={t("privacy.kicker")}
          lede={t("privacy.updated", { date })}
          title={t("privacy.title")}
        />
        {language !== "en" && (
          <p className="text-secondary text-sm">{t("privacy.english")}</p>
        )}
        <article lang="en" className="prose fadein studio-measure">
          <section>
            <p>
              This privacy notice for Shikanime Studio ('we', 'us' , or 'our'),
              describes how and why we might collect, store, use, and/or share
              ('process') your information when you use our services
              ('Services'), such as when you:
            </p>

            <ul>
              <li>
                Visit our website at https://reiya.shikanime.studio/, or any
                website of ours that links to this privacy notice
              </li>
              <li>
                Engage with us in other related ways, including any sales,
                marketing, or events
              </li>
            </ul>

            <p>
              Questions or concerns? Reading this privacy notice will help you
              understand your privacy rights and choices. If you do not agree
              with our policies and practices, please do not use our Services.
              If you still have any questions or concerns, please contact us at
              contact@shikanime.studio.
            </p>
          </section>
          <h2>SUMMARY OF KEY POINTS</h2>
          <section>
            <p>
              <b>
                <em>
                  This summary provides key points from our privacy notice, but
                  you can find out more details about any of these topics by
                  clicking the link following each key point or by using our
                  table of contents below to find the section you are looking
                  for.
                </em>
              </b>
            </p>
            <p>
              <b>What personal information do we process? </b> When you visit,
              use, or navigate our Services, we may process personal information
              depending on how you interact with us and the Services, the
              choices you make, and the products and features you use. Learn
              more about personal information you disclose to us.
            </p>
            <p>
              <b>Do we process any sensitive personal information?</b> We do not
              process sensitive personal information.
            </p>
            <p>
              <b>Do we receive any information from third parties? </b> We do
              not receive any information from third parties.
            </p>
            <p>
              <b>How do we process your information? </b> We process your
              information to provide, improve, and administer our Services,
              communicate with you, for security and fraud prevention, and to
              comply with law. We may also process your information for other
              purposes with your consent. We process your information only when
              we have a valid legal reason to do so. Learn more about how we
              process your information.
            </p>
            <p>
              <b>
                In what situations and with which parties do we share personal
                information?{" "}
              </b>
              We may share information in specific situations and with specific
              third parties. Learn more about when and with whom we share your
              personal information.
            </p>
            <p>
              <b>What are your rights? </b> Depending on where you are located
              geographically, the applicable privacy law may mean you have
              certain rights regarding your personal information. Learn more
              about your privacy rights.
            </p>
            <p>
              <b>How do you exercise your rights?</b> The easiest way to
              exercise your rights is by submitting a data subject access
              request, or by contacting us. We will consider and act upon any
              request in accordance with applicable data protection laws.
            </p>
            <p>
              Want to learn more about what we do with any information we
              collect? Review the privacy notice in full.
            </p>
          </section>
          <h2>TABLE OF CONTENTS</h2>
          <section>
            <ol>
              <li>
                <a href="#what-information-do-we-collect">
                  WHAT INFORMATION DO WE COLLECT?
                </a>
              </li>
              <li>
                <a href="#how-do-we-process-your-information">
                  HOW DO WE PROCESS YOUR INFORMATION?
                </a>
              </li>
              <li>
                <a href="#what-legal-bases-do-we-rely-on-to-process-your-information">
                  WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR PERSONAL
                  INFORMATION?
                </a>
              </li>
              <li>
                <a href="#when-and-with-whom-do-we-share-your-personal-information">
                  WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?
                </a>
              </li>
              <li>
                <a href="#how-do-we-handle-your-social-logins">
                  HOW DO WE HANDLE YOUR SOCIAL LOGINS?
                </a>
              </li>
              <li>
                <a href="#how-long-do-we-keep-your-information">
                  HOW LONG DO WE KEEP YOUR INFORMATION?
                </a>
              </li>
              <li>
                <a href="#do-we-collect-information-from-minors">
                  DO WE COLLECT INFORMATION FROM MINORS?
                </a>
              </li>
              <li>
                <a href="#what-are-your-privacy-rights">
                  WHAT ARE YOUR PRIVACY RIGHTS?
                </a>
              </li>
              <li>
                <a href="#controls-for-do-not-track-features">
                  CONTROLS FOR DO-NOT-TRACK FEATURES
                </a>
              </li>
              <li>
                <a href="#do-we-make-updates-to-this-notice">
                  DO WE MAKE UPDATES TO THIS NOTICE?
                </a>
              </li>
              <li>
                <a href="#how-can-you-contact-us-about-this-notice">
                  HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
                </a>
              </li>
              <li>
                <a href="#how-can-you-review-update-or-delete-the-data-we-collect-from-you">
                  HOW CAN YOU REVIEW, UPDATE, OR DELETE THE DATA WE COLLECT FROM
                  YOU?
                </a>
              </li>
            </ol>
          </section>
          <h2 id="what-information-do-we-collect">
            WHAT INFORMATION DO WE COLLECT?
          </h2>
          <section>
            <p>
              <b>Personal information you disclose to us</b>
            </p>
            <p>
              <b>In Short: </b> We collect personal information that you provide
              to us.
            </p>
            <p>
              We collect personal information that you voluntarily provide to us
              when you express an interest in obtaining information about us or
              our products and Services, when you participate in activities on
              the Services, or otherwise when you contact us.
            </p>
            <p>
              <b>Personal Information Provided by You.</b> The personal
              information that we collect depends on the context of your
              interactions with us and the Services, the choices you make, and
              the products and features you use. The personal information we
              collect may include the following:
            </p>
            <ul>
              <li>usernames</li>
            </ul>

            <p>
              <b>Sensitive Information. </b> We do not process sensitive
              information.
            </p>
            <p>
              <b>Social Media Login Data. </b> We may provide you with the
              option to register with us using your existing social media user
              details, like your Facebook, Twitter, or other social media user.
              If you choose to register in this way, we will collect the
              information described in the section called 'HOW DO WE HANDLE YOUR
              SOCIAL LOGINS?' below.
            </p>
            <p>
              All personal information that you provide to us must be true,
              complete, and accurate, and you must notify us of any changes to
              such personal information.
            </p>
          </section>
          <h2 id="how-do-we-process-your-information">
            HOW DO WE PROCESS YOUR INFORMATION?
          </h2>
          <section>
            <p>
              <b>In Short: </b> We process your information to provide, improve,
              and administer our Services, communicate with you, for security
              and fraud prevention, and to comply with law. We may also process
              your information for other purposes with your consent.
            </p>
            <p>
              <b>
                We process your personal information for a variety of reasons,
                depending on how you interact with our Services, including:
              </b>
            </p>

            <ul>
              <li>
                <b>To save or protect an individual's vital interest. </b> We
                may process your information when necessary to save or protect
                an individual's vital interest, such as to prevent harm.
              </li>
            </ul>
          </section>
          <h2 id="what-legal-bases-do-we-rely-on-to-process-your-information">
            WHAT LEGAL BASES DO WE RELY ON TO PROCESS YOUR INFORMATION?
          </h2>
          <section>
            <p>
              <b>In Short: </b>We only process your personal information when we
              believe it is necessary and we have a valid legal reason (i.e.
              legal basis) to do so under applicable law, like with your
              consent, to comply with laws, to provide you with services to
              enter into or fulfil our contractual obligations, to protect your
              rights, or to fulfil our legitimate business interests.
            </p>
            <p>
              The General Data Protection Regulation (GDPR) and UK GDPR require
              us to explain the valid legal bases we rely on in order to process
              your personal information. As such, we may rely on the following
              legal bases to process your personal information:
            </p>

            <ul>
              <li>
                Consent. We may process your information if you have given us
                permission (i.e. consent) to use your personal information for a
                specific purpose. You can withdraw your consent at any time.
                Learn more about withdrawing your consent.
              </li>
              <li>
                Legal Obligations. We may process your information where we
                believe it is necessary for compliance with our legal
                obligations, such as to cooperate with a law enforcement body or
                regulatory agency, exercise or defend our legal rights, or
                disclose your information as evidence in litigation in which we
                are involved.
              </li>
              <li>
                Vital Interests. We may process your information where we
                believe it is necessary to protect your vital interests or the
                vital interests of a third party, such as situations involving
                potential threats to the safety of any person.
              </li>
            </ul>
          </section>
          <h2 id="when-and-with-whom-do-we-share-your-personal-information">
            WHEN AND WITH WHOM DO WE SHARE YOUR PERSONAL INFORMATION?
          </h2>
          <section>
            <p>
              <b>In Short: </b>We may share information in specific situations
              described in this section and/or with the following third parties.
            </p>
            <p>
              We may need to share your personal information in the following
              situations:
            </p>

            <ul>
              <li>
                <b>Business Transfers. </b> We may share or transfer your
                information in connection with, or during negotiations of, any
                merger, sale of company assets, financing, or acquisition of all
                or a portion of our business to another company.
              </li>
            </ul>
          </section>
          <h2 id="how-do-we-handle-your-social-logins">
            HOW DO WE HANDLE YOUR SOCIAL LOGINS?
          </h2>
          <section>
            <p>
              <b>In Short: </b>If you choose to register or log in to our
              Services using a social media user, we may have access to certain
              information about you.
            </p>
            <p>
              Our Services offer you the ability to register and log in using
              your third-party social media user details (like your Facebook or
              Twitter logins). Where you choose to do this, we will receive
              certain profile information about you from your social media
              provider. The profile information we receive may vary depending on
              the social media provider concerned, but will often include your
              name, email address, friends list, and profile picture, as well as
              other information you choose to make public on such a social media
              platform.
            </p>
            <p>
              We will use the information we receive only for the purposes that
              are described in this privacy notice or that are otherwise made
              clear to you on the relevant Services. Please note that we do not
              control, and are not responsible for, other uses of your personal
              information by your third-party social media provider. We
              recommend that you review their privacy notice to understand how
              they collect, use, and share your personal information, and how
              you can set your privacy preferences on their sites and apps.
            </p>
          </section>
          <h2 id="how-long-do-we-keep-your-information">
            HOW LONG DO WE KEEP YOUR INFORMATION?
          </h2>
          <section>
            <p>
              <b>In Short: </b>We keep your information for as long as necessary
              to fulfil the purposes outlined in this privacy notice unless
              otherwise required by law.
            </p>
            <p>
              We will only keep your personal information for as long as it is
              necessary for the purposes set out in this privacy notice, unless
              a longer retention period is required or permitted by law (such as
              tax, usering, or other legal requirements).
            </p>
            <p>
              When we have no ongoing legitimate business need to process your
              personal information, we will either delete or anonymise such
              information, or, if this is not possible (for example, because
              your personal information has been stored in backup archives),
              then we will securely store your personal information and isolate
              it from any further processing until deletion is possible.
            </p>
          </section>
          <h2 id="do-we-collect-information-from-minors">
            DO WE COLLECT INFORMATION FROM MINORS?
          </h2>
          <section>
            <p>
              <b>In Short: </b>We do not knowingly collect data from or market
              to children under 18 years of age.
            </p>
            <p>
              We do not knowingly solicit data from or market to children under
              18 years of age. By using the Services, you represent that you are
              at least 18 or that you are the parent or guardian of such a minor
              and consent to such minor dependent's use of the Services. If we
              learn that personal information from users less than 18 years of
              age has been collected, we will deactivate the user and take
              reasonable measures to promptly delete such data from our records.
              If you become aware of any data we may have collected from
              children under age 18, please contact us at __________.
            </p>
          </section>
          <h2 id="what-are-your-privacy-rights">
            WHAT ARE YOUR PRIVACY RIGHTS?
          </h2>
          <section>
            <p>
              <b>In Short: </b>In some regions, such as the European Economic
              Area (EEA), United Kingdom (UK), and Switzerland, you have rights
              that allow you greater access to and control over your personal
              information. You may review, change, or terminate your user at any
              time.
            </p>
            <p>
              In some regions (like the EEA, UK, and Switzerland), you have
              certain rights under applicable data protection laws. These may
              include the right (i) to request access and obtain a copy of your
              personal information, (ii) to request rectification or erasure;
              (iii) to restrict the processing of your personal information;
              (vi) if applicable, to data portability; and (vii) not to be
              subject to automated decision-making. In certain circumstances,
              you may also have the right to object to the processing of your
              personal information. You can make such a request by contacting us
              by using the contact details provided in the section 'HOW CAN YOU
              CONTACT US ABOUT THIS NOTICE?' below.
            </p>
            <p>
              We will consider and act upon any request in accordance with
              applicable data protection laws.
            </p>
            <p>
              If you are located in the EEA or UK and you believe we are
              unlawfully processing your personal information, you also have the
              right to complain to your Member State data protection authority
              or UK data protection authority.
            </p>
            <p>
              If you are located in Switzerland, you may contact the Federal
              Data Protection and Information Commissioner.
            </p>
            <p>
              <b>Withdrawing your consent: </b>If we are relying on your consent
              to process your personal information, you have the right to
              withdraw your consent at any time. You can withdraw your consent
              at any time by contacting us by using the contact details provided
              in the section 'HOW CAN YOU CONTACT US ABOUT THIS NOTICE?' below.
            </p>
            <p>
              However, please note that this will not affect the lawfulness of
              the processing before its withdrawal nor, will it affect the
              processing of your personal information conducted in reliance on
              lawful processing grounds other than consent.
            </p>
            <p>
              If you have questions or comments about your privacy rights, you
              may email us at contact@shikanime.studio.
            </p>
          </section>
          <h2 id="controls-for-do-not-track-features">
            CONTROLS FOR DO-NOT-TRACK FEATURES
          </h2>
          <section>
            <p>
              Most web browsers and some mobile operating systems and mobile
              applications include a Do-Not-Track ('DNT') feature or setting you
              can activate to signal your privacy preference not to have data
              about your online browsing activities monitored and collected. At
              this stage no uniform technology standard for recognising and
              implementing DNT signals has been finalised. As such, we do not
              currently respond to DNT browser signals or any other mechanism
              that automatically communicates your choice not to be tracked
              online. If a standard for online tracking is adopted that we must
              follow in the future, we will inform you about that practice in a
              revised version of this privacy notice.
            </p>
          </section>
          <h2 id="do-we-make-updates-to-this-notice">
            DO WE MAKE UPDATES TO THIS NOTICE?
          </h2>
          <section>
            <p>
              <b>In Short: </b>Yes, we will update this notice as necessary to
              stay compliant with relevant laws.
            </p>
            <p>
              We may update this privacy notice from time to time. The updated
              version will be indicated by an updated 'Revised' date and the
              updated version will be effective as soon as it is accessible. If
              we make material changes to this privacy notice, we may notify you
              either by prominently posting a notice of such changes or by
              directly sending you a notification. We encourage you to review
              this privacy notice frequently to be informed of how we are
              protecting your information.
            </p>
          </section>
          <h2 id="how-can-you-contact-us-about-this-notice">
            HOW CAN YOU CONTACT US ABOUT THIS NOTICE?
          </h2>
          <section>
            <p>
              If you have questions or comments about this notice, you may email
              us at{" "}
              <a href="mailto:contact@shikanime.studio">
                {" "}
                contact@shikanime.studio{" "}
              </a>
              .
            </p>
          </section>
          <h2 id="how-can-you-review-update-or-delete-the-data-we-collect-from-you">
            HOW CAN YOU REVIEW, UPDATE, OR DELETE THE DATA WE COLLECT FROM YOU?
          </h2>
          <section>
            <p>
              Based on the applicable laws of your country, you may have the
              right to request access to the personal information we collect
              from you, change that information, or delete it. To request to
              review, update, or delete your personal information, please fill
              out and submit a data subject access request.
            </p>
          </section>
        </article>
      </PageShell>
    </>
  );
}
