// controllers/externalEvent.controller.js
const ExternalEvent = require("../models/externalEvent.model");

/**
 * Commission / pricing rules
 *
 * Input:
 *  - ticketPrice (number)
 *  - withAgent (boolean)
 *
 * Output:
 *  - commissionType: "flat" | "percent" | null
 *  - commissionAmount: number (flat amount or percent value)
 *  - platformFeePerTicket: number (actual amount deducted per ticket)
 *  - organizerNetPerTicket: number (ticketPrice - platformFeePerTicket, never < 0)
 */
function calculateCommission(ticketPrice, withAgent) {
  // Free events: no fee, all zeros
  if (!ticketPrice || ticketPrice <= 0) {
    return {
      commissionType: null,
      commissionAmount: 0,
      platformFeePerTicket: 0,
      organizerNetPerTicket: 0,
    };
  }

  let commissionType = "flat";
  let commissionAmount;

  if (ticketPrice < 5000) {
    if (withAgent) {
      commissionType = "flat";
      commissionAmount = 800;
    } else {
      commissionType = "percent";
      commissionAmount = 1.5;
    }
  } else if (ticketPrice >= 5000 && ticketPrice <= 10000) {
    if (withAgent) {
      commissionType = "flat";
      commissionAmount = 1000;
    } else {
      commissionType = "flat";
      commissionAmount = 700;
    }
  } else if (ticketPrice > 20000 && withAgent) {
    commissionType = "percent";
    commissionAmount = 6;
  } else {
    commissionType = "flat";
    commissionAmount = 700;
  }

  let platformFeePerTicket;
  if (commissionType === "flat") {
    platformFeePerTicket = commissionAmount;
  } else {
    platformFeePerTicket = (commissionAmount / 100) * ticketPrice;
  }

  // Organizer net per ticket cannot go below 0
  const organizerNetPerTicket = Math.max(ticketPrice - platformFeePerTicket, 0);

  return {
    commissionType,
    commissionAmount,
    platformFeePerTicket,
    organizerNetPerTicket,
  };
}

/**
 * GET /api/external-events/pricing-preview
 * Query: ticketPrice, withAgent=true|false
 *
 * Used by frontend to show pricing breakdown before creating event.
 */
exports.getExternalEventPricingPreview = async (req, res) => {
  try {
    const { ticketPrice, withAgent } = req.query;

    if (ticketPrice === undefined) {
      return res.status(400).json({
        success: false,
        message: "ticketPrice is required",
      });
    }

    const price = Number(ticketPrice);
    if (Number.isNaN(price) || price < 0) {
      return res.status(400).json({
        success: false,
        message: "ticketPrice must be a non-negative number",
      });
    }

    const agentFlag =
      typeof withAgent === "string"
        ? withAgent.toLowerCase() === "true"
        : !!withAgent;

    const breakdown = calculateCommission(price, agentFlag);

    return res.json({
      success: true,
      ticketPrice: price,
      withAgent: agentFlag,
      ...breakdown,
    });
  } catch (error) {
    console.error("❌ getExternalEventPricingPreview error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to calculate pricing preview",
      error: error.message,
    });
  }
};

/**
 * POST /api/external-events/create
 * Body:
 *  - eventName, date, location, eventType ("free" | "paid")
 *  - ticketPrice (if paid)
 *  - withAgent (bool)
 *  - minAttendees, maxCapacity
 */
exports.createExternalEvent = async (req, res) => {
  try {
    const organizerId = req.organizer && req.organizer._id
      ? req.organizer._id
      : req.user && req.user._id
      ? req.user._id
      : null;

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "Organizer authentication required",
      });
    }

    const {
      eventName,
      date,
      location,
      eventType,
      ticketPrice,
      withAgent,
      minAttendees,
      maxCapacity,
    } = req.body;

    if (!eventName || !date || !location) {
      return res.status(400).json({
        success: false,
        message: "eventName, date and location are required",
      });
    }

    const normalizedEventType = eventType === "free" ? "free" : "paid";
    const price = normalizedEventType === "free" ? 0 : Number(ticketPrice || 0);

    if (
      normalizedEventType === "paid" &&
      (Number.isNaN(price) || price <= 0)
    ) {
      return res.status(400).json({
        success: false,
        message: "For paid events, ticketPrice must be greater than 0",
      });
    }

    const agentFlag = !!withAgent;

    const pricing = calculateCommission(price, agentFlag);

    const externalEvent = await ExternalEvent.create({
      organizerId,
      eventName,
      date,
      location,
      eventType: normalizedEventType,
      ticketPrice: price,
      withAgent: agentFlag,
      minAttendees: minAttendees || 0,
      maxCapacity: maxCapacity || undefined,
      commissionType: pricing.commissionType,
      commissionAmount: pricing.commissionAmount,
      platformFeePerTicket: pricing.platformFeePerTicket,
      organizerNetPerTicket: pricing.organizerNetPerTicket,
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "External event created and pending approval",
      event: externalEvent,
    });
  } catch (error) {
    console.error("❌ createExternalEvent error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to create external event",
      error: error.message,
    });
  }
};

/**
 * (Optional helper) GET /api/external-events/my
 * If you already have an endpoint for organizers to list their events,
 * you can keep it or ignore this. Keeping controller simple here.
 */
exports.getMyExternalEvents = async (req, res) => {
  try {
    const organizerId = req.organizer && req.organizer._id
      ? req.organizer._id
      : req.user && req.user._id
      ? req.user._id
      : null;

    if (!organizerId) {
      return res.status(401).json({
        success: false,
        message: "Organizer authentication required",
      });
    }

    const events = await ExternalEvent.find({ organizerId }).sort({
      createdAt: -1,
    });

    return res.json({
      success: true,
      events,
    });
  } catch (error) {
    console.error("❌ getMyExternalEvents error:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch external events",
      error: error.message,
    });
  }
};
