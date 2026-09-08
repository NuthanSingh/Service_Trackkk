const mongoose = require('mongoose');

const serviceSchema = new mongoose.Schema({
  serviceDate: { type: Date, required: true },
  serviceType: { type: String, required: true, trim: true, maxlength: 80 },
  cost: { type: Number, required: true, min: 0 },
  description: { type: String, trim: true, maxlength: 500, default: '' }
}, { timestamps: true });

const vehicleSchema = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  name: { type: String, required: true, trim: true, maxlength: 80 },
  registrationNumber: { type: String, required: true, trim: true, uppercase: true, maxlength: 20 },
  model: { type: String, required: true, trim: true, maxlength: 80 },
  fuelType: { type: String, required: true, enum: ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'Other'] },
  purchaseDate: { type: Date, required: true },
  nextServiceDate: { type: Date, default: null },
  services: [serviceSchema]
}, { timestamps: true });

vehicleSchema.index({ owner: 1, registrationNumber: 1 }, { unique: true });

module.exports = mongoose.model('Vehicle', vehicleSchema);
