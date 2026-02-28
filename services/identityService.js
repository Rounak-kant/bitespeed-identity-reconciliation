const Contact = require("../models/Contact");
const { Op } = require("sequelize");
const sequelize = require("../config/db");

async function identifyContact({ email, phoneNumber }) {

  if (!email && !phoneNumber) {
    throw new Error("Email or phoneNumber required");
  }

  return await sequelize.transaction(async (t) => {

    // STEP 1: Find all contacts matching email OR phone
    const matchedContacts = await Contact.findAll({
      where: {
        [Op.or]: [
          email ? { email } : null,
          phoneNumber ? { phoneNumber } : null
        ].filter(Boolean)
      },
      transaction: t
    });

    // STEP 2: If no match → create primary
    if (matchedContacts.length === 0) {
      const newContact = await Contact.create({
        email,
        phoneNumber,
        linkPrecedence: "primary"
      }, { transaction: t });

      return {
        contact: {
          primaryContactId: newContact.id,
          emails: email ? [email] : [],
          phoneNumbers: phoneNumber ? [phoneNumber] : [],
          secondaryContactIds: []
        }
      };
    }

    // STEP 3: Collect all related contacts (expand by linkedId)
    const allRelatedIds = new Set();

    matchedContacts.forEach(c => {
      allRelatedIds.add(c.id);
      if (c.linkedId) allRelatedIds.add(c.linkedId);
    });

    const allRelatedContacts = await Contact.findAll({
      where: {
        [Op.or]: [
          { id: [...allRelatedIds] },
          { linkedId: [...allRelatedIds] }
        ]
      },
      transaction: t
    });

    // STEP 4: Find all primary contacts in this group
    const primaryContacts = allRelatedContacts.filter(
      c => c.linkPrecedence === "primary"
    );

    // STEP 5: Choose oldest primary
    primaryContacts.sort((a, b) => a.createdAt - b.createdAt);
    const oldestPrimary = primaryContacts[0];

    // STEP 6: Merge other primaries into oldest
    for (let primary of primaryContacts) {
      if (primary.id !== oldestPrimary.id) {

        // Convert this primary into secondary
        await Contact.update(
          {
            linkPrecedence: "secondary",
            linkedId: oldestPrimary.id
          },
          {
            where: { id: primary.id },
            transaction: t
          }
        );

        // Update contacts linked to that primary
        await Contact.update(
          { linkedId: oldestPrimary.id },
          {
            where: { linkedId: primary.id },
            transaction: t
          }
        );
      }
    }

    // STEP 7: Check if new info needs to be inserted
    const existingEmails = allRelatedContacts.map(c => c.email);
    const existingPhones = allRelatedContacts.map(c => c.phoneNumber);

    if (
      (email && !existingEmails.includes(email)) ||
      (phoneNumber && !existingPhones.includes(phoneNumber))
    ) {
      await Contact.create({
        email,
        phoneNumber,
        linkedId: oldestPrimary.id,
        linkPrecedence: "secondary"
      }, { transaction: t });
    }

    // STEP 8: Fetch final unified identity
    const finalContacts = await Contact.findAll({
      where: {
        [Op.or]: [
          { id: oldestPrimary.id },
          { linkedId: oldestPrimary.id }
        ]
      },
      transaction: t
    });

    const emails = [
      ...new Set(finalContacts.map(c => c.email).filter(Boolean))
    ];

    const phoneNumbers = [
      ...new Set(finalContacts.map(c => c.phoneNumber).filter(Boolean))
    ];

    const secondaryContactIds = finalContacts
      .filter(c => c.linkPrecedence === "secondary")
      .map(c => c.id);

    return {
      contact: {
        primaryContactId: oldestPrimary.id,
        emails,
        phoneNumbers,
        secondaryContactIds
      }
    };

  });
}

module.exports = identifyContact;