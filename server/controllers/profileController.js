const GSTIN_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const formatProfile = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  phone: user.phone || '',
  billingAddress: user.billingAddress || {},
  shippingAddress: user.shippingAddress || {},
  gstDetails: user.gstDetails || { enabled: false },
});

/**
 * GET /api/profile
 */
export const getProfile = (req, res) => {
  res.status(200).json({ profile: formatProfile(req.user) });
};

/**
 * PUT /api/profile
 */
export const updateProfile = async (req, res, next) => {
  try {
    const { name, phone, billingAddress, shippingAddress, gstDetails } = req.body;
    const user = req.user;

    if (name !== undefined) {
      if (!String(name).trim() || String(name).trim().length < 2) {
        res.status(400);
        throw new Error('Name must be at least 2 characters');
      }
      user.name = String(name).trim();
    }

    if (phone !== undefined) {
      user.phone = String(phone).trim();
    }

    if (billingAddress && typeof billingAddress === 'object') {
      user.billingAddress = {
        fullName: String(billingAddress.fullName || '').trim(),
        phone: String(billingAddress.phone || '').trim(),
        addressLine1: String(billingAddress.addressLine1 || '').trim(),
        addressLine2: String(billingAddress.addressLine2 || '').trim(),
        city: String(billingAddress.city || '').trim(),
        state: String(billingAddress.state || '').trim(),
        postalCode: String(billingAddress.postalCode || '').trim(),
        country: String(billingAddress.country || 'India').trim(),
      };
    }

    if (shippingAddress && typeof shippingAddress === 'object') {
      user.shippingAddress = {
        fullName: String(shippingAddress.fullName || '').trim(),
        phone: String(shippingAddress.phone || '').trim(),
        addressLine1: String(shippingAddress.addressLine1 || '').trim(),
        addressLine2: String(shippingAddress.addressLine2 || '').trim(),
        city: String(shippingAddress.city || '').trim(),
        state: String(shippingAddress.state || '').trim(),
        postalCode: String(shippingAddress.postalCode || '').trim(),
        country: String(shippingAddress.country || 'India').trim(),
      };
    }

    if (gstDetails && typeof gstDetails === 'object') {
      if (gstDetails.enabled) {
        const gstin = String(gstDetails.gstin || '').trim().toUpperCase();
        if (gstin && !GSTIN_REGEX.test(gstin)) {
          res.status(400);
          throw new Error('Invalid 15-character GSTIN format');
        }
        user.gstDetails = {
          enabled: true,
          businessName: String(gstDetails.businessName || '').trim(),
          gstin,
          businessAddress: String(gstDetails.businessAddress || '').trim(),
          state: String(gstDetails.state || '').trim(),
        };
      } else {
        user.gstDetails = {
          enabled: false,
          businessName: '',
          gstin: '',
          businessAddress: '',
          state: '',
        };
      }
    }

    await user.save();
    res.status(200).json({
      message: 'Profile updated successfully',
      profile: formatProfile(user),
    });
  } catch (error) {
    next(error);
  }
};
