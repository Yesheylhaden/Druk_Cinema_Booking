import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import grpc from '@grpc/grpc-js';
import protoLoader from '@grpc/proto-loader';

test('Booking gRPC contract exposes authenticated booking methods',()=>{
 const path=fileURLToPath(new URL('../proto/druk/cinema/booking/v1/booking.proto',import.meta.url));
 const definition=protoLoader.loadSync(path,{keepCase:false,defaults:true,oneofs:true});
 const contract=grpc.loadPackageDefinition(definition).druk.cinema.booking.v1.BookingService;
 assert.ok(contract.service.GetBooking);assert.ok(contract.service.ListMyBookings);
});
