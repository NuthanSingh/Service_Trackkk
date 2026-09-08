const express = require('express');
const mongoose = require('mongoose');
const Vehicle = require('../models/Vehicle');
const requireAuth = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

function vehicleFields(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) body = {};
  const { name, registrationNumber, model, fuelType, purchaseDate, nextServiceDate } = body;
  return { name, registrationNumber, model, fuelType, purchaseDate, nextServiceDate: nextServiceDate || null };
}

function validDate(value) {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

function validVehicle(body) {
  const fields = vehicleFields(body);
  return Boolean(typeof fields.name === 'string' && fields.name.trim() &&
    typeof fields.registrationNumber === 'string' && fields.registrationNumber.trim() &&
    typeof fields.model === 'string' && fields.model.trim() &&
    ['Petrol', 'Diesel', 'Electric', 'Hybrid', 'Other'].includes(fields.fuelType) &&
    validDate(fields.purchaseDate) &&
    (!fields.nextServiceDate || validDate(fields.nextServiceDate)));
}

function validService(body = {}) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return false;
  const { serviceDate, serviceType, cost, description, nextServiceDate } = body;
  return typeof serviceType === 'string' && serviceType.trim().length > 0 && serviceType.length <= 80 &&
    validDate(serviceDate) && cost !== '' && cost !== null && Number.isFinite(Number(cost)) && Number(cost) >= 0 &&
    (description === undefined || description === null || (typeof description === 'string' && description.length <= 500)) &&
    (!nextServiceDate || validDate(nextServiceDate));
}

router.get('/', async (req, res, next) => {
  try {
    const vehicles = await Vehicle.find({ owner: req.userId }).sort({ updatedAt: -1 });
    return res.json({ vehicles });
  } catch (error) { return next(error); }
});

router.get('/:id', async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOne({ _id: req.params.id, owner: req.userId });
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found.' });
    return res.json({ vehicle });
  } catch (error) { return next(error); }
});

router.post('/', async (req, res, next) => {
  try {
    if (!validVehicle(req.body)) return res.status(400).json({ message: 'Complete all required vehicle details with a valid date.' });
    const vehicle = await Vehicle.create({ ...vehicleFields(req.body), owner: req.userId });
    return res.status(201).json({ vehicle });
  } catch (error) { return next(error); }
});

router.put('/:id', async (req, res, next) => {
  try {
    if (!validVehicle(req.body)) return res.status(400).json({ message: 'Complete all required vehicle details with a valid date.' });
    const vehicle = await Vehicle.findOneAndUpdate(
      { _id: req.params.id, owner: req.userId },
      vehicleFields(req.body),
      { new: true, runValidators: true }
    );
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found.' });
    return res.json({ vehicle });
  } catch (error) { return next(error); }
});

router.delete('/:id', async (req, res, next) => {
  try {
    const vehicle = await Vehicle.findOneAndDelete({ _id: req.params.id, owner: req.userId });
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found.' });
    return res.json({ message: 'Vehicle deleted.' });
  } catch (error) { return next(error); }
});

router.post('/:id/services', async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (!validService(body)) {
      return res.status(400).json({ message: 'Enter a valid service date, type, and non-negative cost.' });
    }
    const { serviceDate, serviceType, cost, description, nextServiceDate } = body;
    const vehicle = await Vehicle.findOne({ _id: req.params.id, owner: req.userId });
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found.' });
    vehicle.services.push({ serviceDate, serviceType, cost: Number(cost), description: description || '' });
    if (nextServiceDate) vehicle.nextServiceDate = nextServiceDate;
    await vehicle.save();
    return res.status(201).json({ vehicle });
  } catch (error) { return next(error); }
});

router.put('/:id/services/:serviceId', async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    if (!validService(body)) {
      return res.status(400).json({ message: 'Enter a valid service date, type, and non-negative cost.' });
    }
    const { serviceDate, serviceType, cost, description, nextServiceDate } = body;
    const vehicle = await Vehicle.findOne({ _id: req.params.id, owner: req.userId });
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found.' });
    const service = vehicle.services.id(req.params.serviceId);
    if (!service) return res.status(404).json({ message: 'Service record not found.' });
    service.serviceDate = serviceDate;
    service.serviceType = serviceType.trim();
    service.cost = Number(cost);
    service.description = description || '';
    if (nextServiceDate) vehicle.nextServiceDate = nextServiceDate;
    await vehicle.save();
    return res.json({ vehicle });
  } catch (error) { return next(error); }
});

router.delete('/:id/services/:serviceId', async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.serviceId)) return res.status(400).json({ message: 'Service record not found.' });
    const vehicle = await Vehicle.findOne({ _id: req.params.id, owner: req.userId });
    if (!vehicle) return res.status(404).json({ message: 'Vehicle not found.' });
    const service = vehicle.services.id(req.params.serviceId);
    if (!service) return res.status(404).json({ message: 'Service record not found.' });
    service.deleteOne();
    await vehicle.save();
    return res.json({ vehicle });
  } catch (error) { return next(error); }
});

module.exports = router;
